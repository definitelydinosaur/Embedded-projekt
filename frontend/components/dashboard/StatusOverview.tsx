import { Icon, type IconName } from "@/components/ui/Icon";

type StatusItemProps = {
  icon: IconName;
  label: string;
  value: string;
  detail: string;
};

function StatusItem({ icon, label, value, detail }: StatusItemProps) {
  return (
    <div className="status-item">
      <span className="icon-tile">
        <Icon name={icon} />
      </span>
      <div className="status-copy">
        <span className="muted">{label}</span>
        <strong>{value}</strong>
        <span className="muted small">{detail}</span>
      </div>
    </div>
  );
}

type StatusOverviewProps = {
  position: number;
  lightsOn: number;
};

export function StatusOverview({ position, lightsOn }: StatusOverviewProps) {
  return (
    <section className="status-overview" aria-label="Device summary">
      <StatusItem
        icon="wifi"
        label="Connection"
        value="Ready"
        detail="Demo device"
      />
      <StatusItem
        icon="gauge"
        label="Servo position"
        value={`${position === 0 ? "Closed" : position === 90 ? "Open" : "Moving"} · ${position}°`}
        detail="Servo 01"
      />
      <StatusItem
        icon="bulb"
        label="Lights on"
        value={`${lightsOn} of 2`}
        detail="LED indicators"
      />
    </section>
  );
}
