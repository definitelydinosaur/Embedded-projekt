import type { CSSProperties } from "react";
import { Icon } from "@/components/ui/Icon";

type ServoControlProps = {
  position: number;
  onPositionChange: (position: number) => void;
};

export function ServoControl({
  position,
  onPositionChange,
}: ServoControlProps) {
  const positionLabel = position === 0 ? "Closed" : position === 90 ? "Open" : "Moving";

  return (
    <section className="card servo-card" id="controls">
      <div className="card-heading">
        <div className="heading-main">
          <span className="icon-tile">
            <Icon name="sliders" />
          </span>
          <div>
            <p className="eyebrow">Servo 01</p>
            <h2>Servo position</h2>
          </div>
        </div>
        <span className="pill">Position control</span>
      </div>

      <div className="position-readout">
        <div>
          <p className="eyebrow">Current position</p>
          <strong className="degree-value">{position}°</strong>
        </div>
        <span className="position-state">
          <span className="status-dot" />
          {positionLabel}
        </span>
      </div>

      <div className="range-wrap">
        <input
          aria-label="Servo position in degrees"
          className="servo-range"
          max="90"
          min="0"
          onChange={(event) => onPositionChange(Number(event.target.value))}
          style={{ "--range-progress": `${(position / 90) * 100}%` } as CSSProperties}
          type="range"
          value={position}
        />
        <div className="range-labels">
          <span>Closed · 0°</span>
          <span>Open · 90°</span>
        </div>
      </div>

      <div className="servo-actions">
        <button
          className={`button ${position === 0 ? "button-primary" : "button-secondary"}`}
          onClick={() => onPositionChange(0)}
          type="button"
        >
          Close
        </button>
        <button
          className={`button ${position === 90 ? "button-primary" : "button-secondary"}`}
          onClick={() => onPositionChange(90)}
          type="button"
        >
          Open
        </button>
      </div>
    </section>
  );
}
