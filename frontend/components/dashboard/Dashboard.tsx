
"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";

import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { ManualOverride } from "@/components/dashboard/ManualOverride";
import { ServoControl } from "@/components/dashboard/ServoControl";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { StatusOverview } from "@/components/dashboard/StatusOverview";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3001";
console.log("Backend URL:", BACKEND_URL);
type DoorStatus = "LOCKED" | "UNLOCKED";
type ManualOverrideStatus = "ENABLED" | "DISABLED" | "UNKNOWN";

type Activity = {
  id: number;
  activity: string;
  description: string | null;
  created_at: string;
};

export function Dashboard() {
  const [position, setPosition] = useState(0);

  const [backendConnected, setBackendConnected] = useState(false);
  const [hasDeviceStatus, setHasDeviceStatus] = useState(false);

  const [commandPending, setCommandPending] = useState(false);
  const [commandError, setCommandError] = useState("");

  const [unlockPending, setUnlockPending] = useState(false);
  const [unlockMessage, setUnlockMessage] = useState("");
  const [unlockError, setUnlockError] = useState("");

  const [manualOverride, setManualOverride] = useState(false);
  const [manualOverrideKnown, setManualOverrideKnown] = useState(false);
  const [manualOverridePending, setManualOverridePending] = useState(false);
  const [manualOverrideError, setManualOverrideError] = useState("");

  // Activity feed states
  const [activities, setActivities] = useState<Activity[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState("");

  // Socket.IO: Receive ESP32, manual override, and activity updates
  useEffect(() => {
    const socket = io(BACKEND_URL);

    socket.on("connect", () => {
      console.log("Connected to backend Socket.IO");
      setBackendConnected(true);
    });

    socket.on("disconnect", () => {
      console.log("Disconnected from backend");
      setBackendConnected(false);
    });

    socket.on("door:status", (status: DoorStatus) => {
      console.log("ESP32 reported status:", status);

      if (status !== "LOCKED" && status !== "UNLOCKED") {
        return;
      }

      setPosition(status === "UNLOCKED" ? 90 : 0);
      setHasDeviceStatus(true);
    });

    socket.on(
      "door:manual-override",
      (setting: ManualOverrideStatus) => {
        console.log("Manual override setting received:", setting);

        if (setting !== "ENABLED" && setting !== "DISABLED") {
          return;
        }

        setManualOverride(setting === "ENABLED");
        setManualOverrideKnown(true);
        setManualOverrideError("");
      }
    );

    // Receive new activity entries in real time
    socket.on("activity:new", (activity: Activity) => {
      console.log("New activity received:", activity);

      setActivities((previous) => {
        const updated = [
          activity,
          ...previous.filter((item) => item.id !== activity.id),
        ];

        return updated.slice(0, 20);
      });

      setActivityError("");
    });

    socket.on("connect_error", (error) => {
      console.error("Socket.IO connection error:", error.message);
      setBackendConnected(false);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Load the latest activity logs from Supabase through the backend
  useEffect(() => {
    let cancelled = false;

    async function loadActivities() {
      try {
        const response = await fetch(`${BACKEND_URL}/api/activity`);
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Failed to load activities.");
        }

        if (!cancelled) {
          setActivities(result.activities || []);
          setActivityError("");
        }
      } catch (error) {
        console.error("Failed to load activities:", error);

        if (!cancelled) {
          setActivityError(
            error instanceof Error
              ? error.message
              : "Unable to load activity history."
          );
        }
      } finally {
        if (!cancelled) {
          setActivityLoading(false);
        }
      }
    }

    loadActivities();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load the current retained manual override setting
  useEffect(() => {
    let cancelled = false;

    async function loadManualOverride() {
      try {
        const response = await fetch(
          `${BACKEND_URL}/api/door/manual-override`
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Failed to load manual override.");
        }

        if (cancelled) return;

        if (result.known) {
          setManualOverride(result.enabled);
          setManualOverrideKnown(true);
        }
      } catch (error) {
        console.error("Failed to load manual override:", error);

        if (!cancelled) {
          setManualOverrideError(
            error instanceof Error
              ? error.message
              : "Failed to load manual override."
          );
        }
      }
    }

    loadManualOverride();

    return () => {
      cancelled = true;
    };
  }, []);

  // Verify passcode and unlock door
  async function unlockDoor(passcode: string): Promise<boolean> {
    if (unlockPending) return false;

    setUnlockPending(true);
    setUnlockMessage("");
    setUnlockError("");

    try {
      const response = await fetch(`${BACKEND_URL}/api/door/unlock`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ passcode }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Passcode verification failed.");
      }

      console.log("Passcode accepted. Unlock command sent.");

      setUnlockMessage("Passcode accepted. Opening door...");

      return true;
    } catch (error) {
      console.error("Unlock failed:", error);

      setUnlockError(
        error instanceof Error
          ? error.message
          : "Unable to unlock the door."
      );

      return false;
    } finally {
      setUnlockPending(false);
    }
  }

  // Send CLOSE command through the backend
  async function updatePosition(newPosition: number) {
    if (newPosition !== 0 || position === 0) {
      return;
    }

    setCommandPending(true);
    setCommandError("");

    try {
      const response = await fetch(`${BACKEND_URL}/api/door/command`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ command: "CLOSE" }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to send command.");
      }

      console.log("Close command sent.");
    } catch (error) {
      console.error("Command failed:", error);

      setCommandError(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setCommandPending(false);
    }
  }

  // Enable or disable the physical push button
  async function updateManualOverride(enabled: boolean) {
    if (manualOverridePending) return;

    const previousValue = manualOverride;

    setManualOverridePending(true);
    setManualOverrideError("");

    setManualOverride(enabled);

    try {
      const response = await fetch(
        `${BACKEND_URL}/api/door/manual-override`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ enabled }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to update manual override."
        );
      }

      console.log("Manual override command sent:", result.setting);
    } catch (error) {
      console.error("Manual override update failed:", error);

      setManualOverride(previousValue);

      setManualOverrideError(
        error instanceof Error
          ? error.message
          : "Failed to update manual override."
      );
    } finally {
      setManualOverridePending(false);
    }
  }

  return (
    <div className="dashboard-shell" id="overview">
      <Sidebar />

      <main className="main-content">
        <div className="content-inner">
          <header className="page-header">
            <div>
              <div className="breadcrumb">
                <span>Your workspace</span>
                <span className="breadcrumb-divider">/</span>
                <span>Device 01</span>
              </div>

              <h1>Device overview</h1>

              <p className="page-subtitle">
                A simple view of what’s happening with your microcontroller.
              </p>
            </div>

            <div className="device-presence">
              <span className="online-badge">
                <span className="status-dot" />
                {backendConnected
                  ? "Backend connected"
                  : "Backend disconnected"}
              </span>

              <span className="muted small">
                {hasDeviceStatus
                  ? "ESP32 status received"
                  : "Waiting for ESP32 status"}
              </span>
            </div>
          </header>

          <StatusOverview position={position} />

          <div className="dashboard-grid">
            <ServoControl
              position={position}
              onPositionChange={updatePosition}
              onUnlock={unlockDoor}
              unlockPending={unlockPending}
              unlockMessage={unlockMessage}
              unlockError={unlockError}
            />

            <div className="side-cards">
              <ManualOverride
                enabled={manualOverride}
                onChange={updateManualOverride}
              />

              {manualOverridePending && (
                <p className="muted small">
                  Updating manual override...
                </p>
              )}

              {!manualOverrideKnown && (
                <p className="muted small">
                  Waiting for manual override setting...
                </p>
              )}

              {manualOverrideError && (
                <p className="page-subtitle" role="alert">
                  Manual override error: {manualOverrideError}
                </p>
              )}
            </div>
          </div>

          {commandError && (
            <p className="page-subtitle" role="alert">
              Command error: {commandError}
            </p>
          )}

          {commandPending && (
            <p className="muted small">
              Sending close command to ESP32...
            </p>
          )}

          <ActivityFeed
            activities={activities}
            loading={activityLoading}
            error={activityError}
          />

          <footer className="page-footer">
            <span>
              Control Desk <span className="footer-dot">·</span> Live environment
            </span>

            <span>
              Device 01 <span className="footer-dot">·</span>{" "}
              {hasDeviceStatus ? "Status received" : "Awaiting status"}
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}
