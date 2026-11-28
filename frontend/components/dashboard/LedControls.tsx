import { Icon } from "@/components/ui/Icon";

type LedControlsProps = {
  leds: boolean[];
  onChange: (index: number, enabled: boolean) => void;
};

export function LedControls({ leds, onChange }: LedControlsProps) {
  const enabledCount = leds.filter(Boolean).length;

  return (
    <section className="card led-card">
      <div className="card-heading compact-heading led-heading">
        <div className="heading-main">
          <span className="icon-tile">
            <Icon name="bulb" />
          </span>
          <div>
            <p className="eyebrow">Output</p>
            <h2>LED controls</h2>
          </div>
        </div>
        <span className="muted">{enabledCount} / 2 on</span>
      </div>

      <div className="led-list">
        {leds.map((enabled, index) => (
          <div className="led-row" key={`led-${index + 1}`}>
            <span className={`led-indicator led-${index + 1}${enabled ? " is-on" : ""}`} />
            <div className="led-copy">
              <strong>LED 0{index + 1}</strong>
              <span className="muted small">
                {index === 0 ? "Status light" : "Activity light"}
              </span>
            </div>
            <label className="switch">
              <input
                aria-label={`LED 0${index + 1}`}
                checked={enabled}
                onChange={(event) => onChange(index, event.target.checked)}
                type="checkbox"
              />
              <span className="switch-track" />
            </label>
          </div>
        ))}
      </div>
    </section>
  );
}
