"use client";

import { useState } from "react";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { LedControls } from "@/components/dashboard/LedControls";
import { ManualOverride } from "@/components/dashboard/ManualOverride";
import { ServoControl } from "@/components/dashboard/ServoControl";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { StatusOverview } from "@/components/dashboard/StatusOverview";

export function Dashboard() {
  const [position, setPosition] = useState(0);
  const [manualOverride, setManualOverride] = useState(true);
  const [leds, setLeds] = useState([true, false]);
  const lightsOn = leds.filter(Boolean).length;

  function updateLed(index: number, enabled: boolean) {
    setLeds((current) =>
      current.map((isEnabled, ledIndex) =>
        ledIndex === index ? enabled : isEnabled,
      ),
    );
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
              <span className="online-badge"><span className="status-dot" />Demo online</span>
              <span className="muted small">Not linked to hardware</span>
            </div>
          </header>

          <StatusOverview lightsOn={lightsOn} position={position} />

          <div className="dashboard-grid">
            <ServoControl onPositionChange={setPosition} position={position} />
            <div className="side-cards">
              <ManualOverride enabled={manualOverride} onChange={setManualOverride} />
              <LedControls leds={leds} onChange={updateLed} />
            </div>
          </div>

          <ActivityFeed />
          <footer className="page-footer">
            <span>Control Desk <span className="footer-dot">·</span> Demo environment</span>
            <span>Device 01 <span className="footer-dot">·</span> Last synced just now</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
