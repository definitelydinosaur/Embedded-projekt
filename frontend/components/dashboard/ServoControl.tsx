
import type { CSSProperties, FormEvent } from "react";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

type ServoControlProps = {
  position: number;
  onPositionChange: (position: number) => void;
  onUnlock: (passcode: string) => Promise<boolean>;
  unlockPending: boolean;
  unlockMessage: string;
  unlockError: string;
};

export function ServoControl({
  position,
  onPositionChange,
  onUnlock,
  unlockPending,
  unlockMessage,
  unlockError,
}: ServoControlProps) {
  const [passcode, setPasscode] = useState("");

  const positionLabel =
    position === 0 ? "Closed" : position === 90 ? "Open" : "Moving";

  function appendDigit(digit: string) {
    setPasscode((current) =>
      current.length < 6 ? `${current}${digit}` : current,
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (passcode.length !== 6 || unlockPending) {
      return;
    }

    const success = await onUnlock(passcode);

    if (success) {
      setPasscode("");
    }
  }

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
          aria-label="Slide to close the door"
          className="servo-range"
          disabled={position === 0}
          step="90"
          min="0"
          max="90"
          onChange={(event) =>
            onPositionChange(Number(event.target.value))
          }
          style={
            {
              "--range-progress": `${(position / 90) * 100}%`,
            } as CSSProperties
          }
          type="range"
          value={position}
        />
        <div className="range-labels">
          <span>Closed · 0°</span>
          <span>Open · 90°</span>
        </div>
        <p className="muted small">
          Use the passcode keypad to unlock. The slider is available only to close.
        </p>
      </div>

      <form className="passcode-form" onSubmit={handleSubmit}>
        <p className="eyebrow">Enter 6-digit passcode</p>

        <div
          aria-label={`${passcode.length} of 6 digits entered`}
          className="passcode-display"
          role="img"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <span
              aria-hidden="true"
              className={`passcode-digit${
                index < passcode.length ? " is-filled" : ""
              }`}
              key={index}
            />
          ))}
        </div>

        <div
          aria-label="Passcode keypad"
          className="keypad-grid"
          role="group"
        >
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(
            (digit) => (
              <button
                aria-label={`Enter ${digit}`}
                className="keypad-key"
                key={digit}
                onClick={() => appendDigit(digit)}
                type="button"
                disabled={unlockPending}
              >
                {digit}
              </button>
            ),
          )}

          <button
            className="keypad-key keypad-key-utility"
            disabled={passcode.length === 0 || unlockPending}
            onClick={() => setPasscode("")}
            type="button"
          >
            Clear
          </button>

          <button
            aria-label="Enter 0"
            className="keypad-key"
            onClick={() => appendDigit("0")}
            type="button"
            disabled={unlockPending}
          >
            0
          </button>

          <button
            aria-label="Delete last digit"
            className="keypad-key keypad-key-utility"
            disabled={passcode.length === 0 || unlockPending}
            onClick={() =>
              setPasscode((current) => current.slice(0, -1))
            }
            type="button"
          >
            Delete
          </button>
        </div>

        <button
          className="button button-primary"
          disabled={passcode.length !== 6 || unlockPending}
          type="submit"
        >
          {unlockPending ? "Verifying..." : "Unlock"}
        </button>

        {unlockMessage && (
          <p className="muted small" role="status">
            {unlockMessage}
          </p>
        )}

        {unlockError && (
          <p className="page-subtitle" role="alert">
            {unlockError}
          </p>
        )}
      </form>
    </section>
  );
}
