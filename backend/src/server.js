
require("dotenv").config();

const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const http = require("http");
const { Server } = require("socket.io");

const {
  connectMQTT,
  publishCommand,
  publishManualOverride,
  getCurrentStatus,
  getCurrentManualOverride,
} = require("./mqtt");

// Validate the configured passcode
const DOOR_PASSCODE = process.env.DOOR_PASSCODE;

if (!/^\d{6}$/.test(DOOR_PASSCODE || "")) {
  throw new Error("DOOR_PASSCODE must be exactly 6 digits in .env");
}

const FACE_RECOGNITION_URL =
  process.env.FACE_RECOGNITION_URL || "http://127.0.0.1:8001";
const FACE_UNLOCK_ENABLED = process.env.FACE_UNLOCK_ENABLED === "true";
const FACE_UNLOCK_ALLOWED_EMPLOYEE_IDS = new Set(
  (process.env.FACE_UNLOCK_ALLOWED_EMPLOYEE_IDS || "")
    .split(",")
    .map((employeeId) => employeeId.trim())
    .filter(Boolean)
);
const MAX_FACE_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_FACE_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
class UnsupportedFaceImageTypeError extends Error {}

const faceImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FACE_IMAGE_SIZE,
    files: 1,
    fields: 0,
    parts: 1,
  },
  fileFilter: (req, file, callback) => {
    if (!ALLOWED_FACE_IMAGE_TYPES.has(file.mimetype)) {
      callback(new UnsupportedFaceImageTypeError("Unsupported face image type."));
      return;
    }

    callback(null, true);
  },
}).single("file");

const app = express();
const server = http.createServer(app);
const supabase = require("./supabase");

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

const io = new Server(server, {
  cors: {
    origin: FRONTEND_URL,
    methods: ["GET", "POST"],
  },
});

app.use(cors({
  origin: FRONTEND_URL,
}));

app.use(express.json());

// Connect to EMQX
connectMQTT(io);

// API: Check backend status
app.get("/api/health", (req, res) => {
  res.json({
    message: "Backend is running",
    doorStatus: getCurrentStatus(),
    manualOverride: getCurrentManualOverride(),
  });
});

// API: Get current door status
app.get("/api/door/status", (req, res) => {
  res.json({
    status: getCurrentStatus(),
  });
});

// API: Get current manual override setting
app.get("/api/door/manual-override", (req, res) => {
  const setting = getCurrentManualOverride();

  res.json({
    setting,
    enabled: setting === "ENABLED",
    known: setting !== "UNKNOWN",
  });
});

// API: Unlock using passcode
app.post("/api/door/unlock", async (req, res) => {
  try {
    const { passcode } = req.body;

    if (typeof passcode !== "string" || !/^\d{6}$/.test(passcode)) {
      return res.status(400).json({
        error: "Please enter a valid 6-digit passcode.",
      });
    }

    const submitted = Buffer.from(passcode);
    const configured = Buffer.from(DOOR_PASSCODE);

    const isCorrect = crypto.timingSafeEqual(submitted, configured);

    if (!isCorrect) {
      return res.status(401).json({
        error: "Incorrect passcode. Please try again.",
      });
    }

    await publishCommand("OPEN");

    res.json({
      message: "Passcode accepted. Unlock command sent.",
      command: "OPEN",
    });

  } catch (error) {
    console.error("Unlock error:", error.message);

    res.status(503).json({
      error: "Unable to send unlock command. Check the connection.",
    });
  }
});

// API: Recognize a face and authorize a door unlock on the backend
app.post(
  "/api/door/unlock/face",
  (req, res, next) => {
    faceImageUpload(req, res, (error) => {
      if (!error) {
        next();
        return;
      }

      console.warn("Face image upload rejected:", error.message);

      if (error.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({
          error: "Image exceeds the 5 MB limit.",
        });
        return;
      }

      if (error instanceof UnsupportedFaceImageTypeError) {
        res.status(415).json({
          error: "Unsupported image format. Use JPEG, PNG, or WEBP.",
        });
        return;
      }

      res.status(400).json({
        error: "Invalid image upload. Upload one image using the file field.",
      });
    });
  },
  async (req, res) => {
    if (req.body && Object.keys(req.body).length > 0) {
      return res.status(400).json({
        error: "Only an image file is accepted.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: "Please upload an image.",
      });
    }

    const formData = new FormData();
    const fileExtension = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    }[req.file.mimetype];

    formData.append(
      "file",
      new Blob([req.file.buffer], { type: req.file.mimetype }),
      `capture.${fileExtension}`
    );

    let recognitionResponse;

    try {
      recognitionResponse = await fetch(
        new URL("/recognize", FACE_RECOGNITION_URL),
        {
          method: "POST",
          body: formData,
          signal: AbortSignal.timeout(10000),
        }
      );
    } catch (error) {
      console.error("Face recognition service request failed:", error.message);

      if (error.name === "TimeoutError") {
        return res.status(504).json({
          error: "Face recognition service timed out. Please try again.",
        });
      }

      return res.status(503).json({
        error: "Face recognition service is unavailable.",
      });
    }

    if (!recognitionResponse.ok) {
      console.error(
        "Face recognition service returned status:",
        recognitionResponse.status
      );

      return res.status(502).json({
        error: "Face recognition service could not process the image.",
      });
    }

    let recognition;

    try {
      recognition = await recognitionResponse.json();
    } catch (error) {
      if (error.name === "TimeoutError") {
        return res.status(504).json({
          error: "Face recognition service timed out. Please try again.",
        });
      }

      return res.status(502).json({
        error: "Face recognition service returned an invalid response.",
      });
    }

    if (!recognition || typeof recognition !== "object") {
      return res.status(502).json({
        error: "Face recognition service returned an invalid response.",
      });
    }

    if (
      recognition.status === "unknown" ||
      recognition.status === "no_face" ||
      recognition.status === "multiple_faces"
    ) {
      const messages = {
        unknown: "Face not recognized.",
        no_face: "No face detected.",
        multiple_faces: "Only one face should be visible.",
      };

      return res.json({
        status: recognition.status,
        message: messages[recognition.status],
      });
    }

    if (
      recognition.status !== "recognized" ||
      !Number.isSafeInteger(recognition.employee_id) ||
      recognition.employee_id < 0 ||
      typeof recognition.name !== "string" ||
      recognition.name.trim().length === 0 ||
      typeof recognition.score !== "number" ||
      !Number.isFinite(recognition.score) ||
      recognition.score < 0 ||
      recognition.score > 1
    ) {
      return res.status(502).json({
        error: "Face recognition service returned an invalid response.",
      });
    }

    const employee = {
      name: recognition.name.trim(),
      score: recognition.score,
    };

    if (
      !FACE_UNLOCK_ALLOWED_EMPLOYEE_IDS.has(
        String(recognition.employee_id)
      )
    ) {
      return res.status(403).json({
        status: "not_authorized",
        message: "This employee is not authorized for face-based door access.",
        employee,
      });
    }

    if (!FACE_UNLOCK_ENABLED) {
      return res.status(403).json({
        status: "liveness_required",
        message:
          "Face recognized and authorized, but liveness verification is still required before unlocking.",
        employee,
      });
    }

    try {
      await publishCommand("OPEN");
    } catch (error) {
      console.error("Face unlock command failed:", error.message);

      return res.status(503).json({
        error: "Unable to send unlock command. Check the connection.",
      });
    }

    return res.json({
      status: "unlocked",
      message: "Face recognized and unlock command sent.",
      employee,
    });
  }
);

// API: Send CLOSE command only
app.post("/api/door/command", async (req, res) => {
  try {
    const { command } = req.body;

    if (command !== "CLOSE") {
      return res.status(403).json({
        error: "OPEN requires passcode verification. Use /api/door/unlock.",
      });
    }

    await publishCommand("CLOSE");

    res.json({
      message: "Command published successfully.",
      command,
    });

  } catch (error) {
    console.error("Command error:", error.message);

    res.status(503).json({
      error: error.message,
    });
  }
});

// API: Enable or disable physical push button
app.post("/api/door/manual-override", async (req, res) => {
  try {
    const { enabled } = req.body;

    if (typeof enabled !== "boolean") {
      return res.status(400).json({
        error: "Enabled must be true or false.",
      });
    }

    await publishManualOverride(enabled);

    res.json({
      message: "Manual override setting published successfully.",
      setting: enabled ? "ENABLED" : "DISABLED",
      enabled,
    });

  } catch (error) {
    console.error("Manual override error:", error.message);

    res.status(503).json({
      error: error.message,
    });
  }
});

// API: Get recent activity logs
app.get("/api/activity", async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 20, 1),
      100
    );

    const { data, error } = await supabase
      .from("door_activity_logs")
      .select("id, activity, description, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("Activity fetch error:", error.message);

      return res.status(500).json({
        error: "Unable to retrieve activity logs.",
      });
    }

    res.json({ activities: data });
  } catch (error) {
    console.error("Activity route error:", error.message);

    res.status(500).json({
      error: "Unable to retrieve activity logs.",
    });
  }
});

// Socket.IO connection
io.on("connection", (socket) => {
  console.log("Frontend connected:", socket.id);

  socket.emit("door:status", getCurrentStatus());
  socket.emit("door:manual-override", getCurrentManualOverride());

  socket.on("disconnect", () => {
    console.log("Frontend disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});
