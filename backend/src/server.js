
const express = require("express");
const cors = require("cors");
const http = require("http");
const path = require("path");
const fs = require("fs");
const mqtt = require("mqtt");
const { Server } = require("socket.io");

require("dotenv").config();

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 4000;
const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:3000";

app.use(cors({ origin: FRONTEND_URL }));
app.use(express.json());

const io = new Server(server, {
  cors: { origin: FRONTEND_URL },
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Backend is running!",
  });
});

// AWS IoT MQTT configuration
let mqttClient;

function connectMQTT() {
  const requiredEnv = [
    "MQTT_ENDPOINT",
    "MQTT_CLIENT_ID",
    "MQTT_CERT_PATH",
    "MQTT_KEY_PATH",
    "MQTT_CA_PATH",
    "MQTT_COMMAND_TOPIC",
    "MQTT_DATA_TOPIC",
  ];

  const missing = requiredEnv.filter(
    (key) => !process.env[key]
  );

  if (missing.length > 0) {
    console.error("Missing MQTT environment variables:", missing);
    return;
  }

  // Resolve certificate paths relative to the backend folder
  const certPath = (file) =>
    path.resolve(__dirname, "..", process.env[file]);

  let cert;
  let key;
  let ca;

  try {
    cert = fs.readFileSync(certPath("MQTT_CERT_PATH"));
    key = fs.readFileSync(certPath("MQTT_KEY_PATH"));
    ca = fs.readFileSync(certPath("MQTT_CA_PATH"));
  } catch (err) {
    console.error("Failed to load MQTT certificate files:", err.message);
    return;
  }

  console.log("Initializing AWS IoT MQTT connection...");
  console.log("MQTT Client ID:", process.env.MQTT_CLIENT_ID);
  console.log("MQTT Endpoint:", process.env.MQTT_ENDPOINT);
  console.log("MQTT Data Topic:", process.env.MQTT_DATA_TOPIC);
  console.log("MQTT Command Topic:", process.env.MQTT_COMMAND_TOPIC);

  mqttClient = mqtt.connect(process.env.MQTT_ENDPOINT, {
    clientId: process.env.MQTT_CLIENT_ID,
    cert,
    key,
    ca,
    rejectUnauthorized: true,
    keepalive: 60,
    reconnectPeriod: 5000,
    connectTimeout: 30000,
    clean: true,
  });

  mqttClient.on("connect", (connack) => {
    console.log("Connected to AWS IoT Core!");
    console.log("CONNACK received:", connack);

    mqttClient.subscribe(
      process.env.MQTT_DATA_TOPIC,
      (err, granted) => {
        if (err) {
          console.error("MQTT subscription failed:", err.message);
          return;
        }

        console.log("Subscription result:", granted);
      }
    );
  });

  mqttClient.on("message", (topic, message) => {
    const rawMessage = message.toString();

    let data;

    try {
      data = JSON.parse(rawMessage);
    } catch {
      data = { raw: rawMessage };
    }

    console.log("Device message received:", data);

    // Forward device updates to the web app
    io.emit("device:update", {
      topic,
      data,
    });
  });

  mqttClient.on("error", (err) => {
    console.error("MQTT ERROR:", err);
  });

  mqttClient.on("reconnect", () => {
    console.log("MQTT RECONNECTING...");
  });

  mqttClient.on("close", () => {
    console.log("MQTT CONNECTION CLOSED.");
  });

  mqttClient.on("offline", () => {
    console.log("MQTT CLIENT OFFLINE.");
  });

  mqttClient.on("disconnect", (packet) => {
    console.log("MQTT DISCONNECT PACKET:", packet);
  });

  mqttClient.on("end", () => {
    console.log("MQTT CLIENT ENDED.");
  });
}

// Receive commands from the web app
io.on("connection", (socket) => {
  console.log("Frontend connected:", socket.id);

  socket.on("device:command", (command) => {
    if (!mqttClient || !mqttClient.connected) {
      socket.emit("device:error", {
        message: "AWS IoT Core is not connected.",
      });
      return;
    }

    mqttClient.publish(
      process.env.MQTT_COMMAND_TOPIC,
      JSON.stringify(command),
      { qos: 1 },
      (err) => {
        if (err) {
          console.error("Command publishing failed:", err.message);

          socket.emit("device:error", {
            message: "Failed to send device command.",
          });

          return;
        }

        console.log("Command sent:", command);
      }
    );
  });

  socket.on("disconnect", () => {
    console.log("Frontend disconnected:", socket.id);
  });
});

// Start server and connect to AWS
server.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
  connectMQTT();
});
