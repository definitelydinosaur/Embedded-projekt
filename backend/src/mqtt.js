
const mqtt = require("mqtt");
const supabase = require("./supabase");

const COMMAND_TOPIC = "door/servo/command";
const STATUS_TOPIC = "door/servo/status";
const MANUAL_OVERRIDE_TOPIC = "door/servo/manual-override";

let mqttClient;
let currentStatus = "UNKNOWN";
let currentManualOverride = "UNKNOWN";

async function saveActivity(io, activity, description) {
  try {
    const { data, error } = await supabase
      .from("door_activity_logs")
      .insert({
        activity,
        description,
      })
      .select()
      .single();

    if (error) {
      console.error("Supabase activity logging failed:", error.message);
      return;
    }

    console.log("Activity saved:", data.activity);

    // Send the saved activity to connected dashboards
    io.emit("activity:new", data);
  } catch (error) {
    console.error("Activity logging error:", error.message);
  }
}

function connectMQTT(io) {
  const host = process.env.MQTT_HOST;
  const port = Number(process.env.MQTT_PORT);
  const username = process.env.MQTT_USERNAME;
  const password = process.env.MQTT_PASSWORD;

  mqttClient = mqtt.connect(`mqtts://${host}:${port}`, {
    username,
    password,
    clientId: `web_backend_${Math.random().toString(16).slice(2, 10)}`,
    clean: true,
    reconnectPeriod: 5000,
    connectTimeout: 10000,
  });

  mqttClient.on("connect", () => {
    console.log("Connected to EMQX!");

    mqttClient.subscribe(
      [STATUS_TOPIC, MANUAL_OVERRIDE_TOPIC],
      { qos: 1 },
      (err) => {
        if (err) {
          console.error("MQTT subscription failed:", err.message);
          return;
        }

        console.log(`Subscribed to ${STATUS_TOPIC}`);
        console.log(`Subscribed to ${MANUAL_OVERRIDE_TOPIC}`);
      }
    );
  });

  mqttClient.on("message", (topic, message) => {
    const value = message.toString().trim();

    if (topic === STATUS_TOPIC) {
      if (value !== "LOCKED" && value !== "UNLOCKED") {
        console.warn("Unknown door status:", value);
        return;
      }

      const previousStatus = currentStatus;
      currentStatus = value;

      console.log("Door status:", currentStatus);
      io.emit("door:status", currentStatus);

      // Don't log the initial status received after connecting.
      if (previousStatus !== "UNKNOWN" && previousStatus !== value) {
        if (value === "UNLOCKED") {
          saveActivity(
            io,
            "Door Unlocked",
            "The door changed to the unlocked state."
          );
        } else {
          saveActivity(
            io,
            "Door Locked",
            "The door changed to the locked state."
          );
        }
      }
    }

    if (topic === MANUAL_OVERRIDE_TOPIC) {
      if (value !== "ENABLED" && value !== "DISABLED") {
        console.warn("Unknown manual override setting:", value);
        return;
      }

      const previousSetting = currentManualOverride;
      currentManualOverride = value;

      console.log("Manual override:", currentManualOverride);
      io.emit("door:manual-override", currentManualOverride);

      // Don't log the initial retained setting.
      if (previousSetting !== "UNKNOWN" && previousSetting !== value) {
        if (value === "ENABLED") {
          saveActivity(
            io,
            "Manual Override Enabled",
            "The physical push button has been enabled."
          );
        } else {
          saveActivity(
            io,
            "Manual Override Disabled",
            "The physical push button has been disabled."
          );
        }
      }
    }
  });

  mqttClient.on("reconnect", () => {
    console.log("Reconnecting to EMQX...");
  });

  mqttClient.on("error", (err) => {
    console.error("MQTT error:", err.message);
  });

  mqttClient.on("close", () => {
    console.log("MQTT connection closed.");
  });

  return mqttClient;
}

function publishCommand(command) {
  if (!mqttClient || !mqttClient.connected) {
    throw new Error("MQTT broker is not connected.");
  }

  if (command !== "OPEN" && command !== "CLOSE") {
    throw new Error("Invalid command.");
  }

  return new Promise((resolve, reject) => {
    mqttClient.publish(
      COMMAND_TOPIC,
      command,
      { qos: 1, retain: false },
      (err) => {
        if (err) {
          reject(err);
          return;
        }

        console.log("Published command:", command);
        resolve();
      }
    );
  });
}

function publishManualOverride(enabled) {
  if (!mqttClient || !mqttClient.connected) {
    throw new Error("MQTT broker is not connected.");
  }

  if (typeof enabled !== "boolean") {
    throw new Error("Manual override must be a boolean.");
  }

  const setting = enabled ? "ENABLED" : "DISABLED";

  return new Promise((resolve, reject) => {
    mqttClient.publish(
      MANUAL_OVERRIDE_TOPIC,
      setting,
      { qos: 1, retain: true },
      (err) => {
        if (err) {
          reject(err);
          return;
        }

        console.log("Published manual override:", setting);
        resolve();
      }
    );
  });
}

function getCurrentStatus() {
  return currentStatus;
}

function getCurrentManualOverride() {
  return currentManualOverride;
}

module.exports = {
  connectMQTT,
  publishCommand,
  publishManualOverride,
  getCurrentStatus,
  getCurrentManualOverride,
};
