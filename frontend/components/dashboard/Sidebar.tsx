import { Icon } from "@/components/ui/Icon";

const navigation = [
  { label: "Overview", href: "#overview", icon: "board" as const },
  { label: "Controls", href: "#controls", icon: "sliders" as const },
  { label: "Activity", href: "#activity", icon: "clock" as const },
];

export function Sidebar() {
  return (
    <aside className="sidebar">
      <a className="brand" href="#overview" aria-label="Control Desk home">
        <span className="brand-mark">
          <Icon name="gauge" />
        </span>
        <span>Control Desk</span>
      </a>

      <div className="sidebar-group">
        <p className="eyebrow sidebar-label">Your workspace</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item, index) => (
            <a
              className={`nav-link${index === 0 ? " active" : ""}`}
              href={item.href}
              key={item.label}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <div className="sidebar-status">
          <span className="status-dot" />
          <div>
            <span className="muted small">Device status</span>
            <strong>Ready</strong>
          </div>
          <span className="status-check">✓</span>
        </div>
        <p className="sidebar-note">Live device <span>·</span> hardware connected</p>
        <a className="recent-link" href="#activity">
          <Icon name="activity" />
          <span>Recent activity</span>
          <Icon className="recent-chevron" name="chevron" />
        </a>
        <div className="workspace-profile">
          <div className="avatar">JD</div>
          <div className="profile-copy">
            <strong>Jordan Davis</strong>
            <span>Personal workspace</span>
          </div>
          <span className="profile-more">···</span>
        </div>
      </div>
    </aside>
  );
}
