
require("dotenv").config();

const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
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
