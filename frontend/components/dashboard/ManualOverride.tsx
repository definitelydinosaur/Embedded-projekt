import { Icon } from "@/components/ui/Icon";

type ManualOverrideProps = {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
};

export function ManualOverride({ enabled, onChange }: ManualOverrideProps) {
  return (
    <section className="card override-card">
      <div className="card-heading compact-heading">
        <div className="heading-main">
          <span className="icon-tile">
            <Icon name="pulse" />
          </span>
          <div>
            <p className="eyebrow">Input</p>
            <h2>Manual override</h2>
          </div>
        </div>
        <span className={`enabled-label${enabled ? "" : " disabled-label"}`}>
          {enabled ? "Enabled" : "Disabled"}
        </span>
      </div>

      <div className="override-row">
        <div>
          <strong>Physical pushbutton</strong>
          <p className="muted">Allow the board’s button to control the servo.</p>
        </div>
        <label className="switch">
          <input
            aria-label="Enable physical pushbutton"
            checked={enabled}
            onChange={(event) => onChange(event.target.checked)}
            type="checkbox"
          />
          <span className="switch-track" />
        </label>
      </div>
      <p className="override-note">Software controls stay available either way.</p>
    </section>
  );
}
