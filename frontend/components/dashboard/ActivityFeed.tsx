
type Activity = {
  id: number;
  activity: string;
  description: string | null;
  created_at: string;
};

type ActivityFeedProps = {
  activities: Activity[];
  loading: boolean;
  error: string;
};

function formatRelativeTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "Unknown time";

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 10) return "Just now";
  if (seconds < 60) return `${seconds} seconds ago`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;

  return date.toLocaleString();
}

function getActivityIcon(activity: string) {
  const normalized = activity.toLowerCase();

  if (normalized.includes("unlock")) return "🔓";
  if (normalized.includes("lock")) return "🔒";
  if (normalized.includes("enabled")) return "🟢";
  if (normalized.includes("disabled")) return "⚪";

  return "📋";
}

export function ActivityFeed({
  activities,
  loading,
  error,
}: ActivityFeedProps) {
  return (
    <section className="card activity-card" id="activity">
      <div className="activity-header">
        <div>
          <p className="eyebrow">Device history</p>
          <h2>Recent activity</h2>
        </div>

        <span className="activity-count">
          {activities.length} {activities.length === 1 ? "event" : "events"}
        </span>
      </div>

      {loading && activities.length === 0 && (
        <p className="activity-empty">Loading activity...</p>
      )}

      {error && (
        <p className="activity-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && activities.length === 0 && (
        <p className="activity-empty">
          No activity yet. Device events will appear here.
        </p>
      )}

      {activities.length > 0 && (
        <div
          aria-label="Recent activity events"
          className="activity-list"
          role="region"
          tabIndex={0}
        >
          {activities.map((item) => (
            <div className="activity-item" key={item.id}>
              <div className="activity-icon" aria-hidden="true">
                {getActivityIcon(item.activity)}
              </div>

              <div className="activity-details">
                <div className="activity-item-header">
                  <h3>{item.activity}</h3>
                  <span className="activity-time">
                    {formatRelativeTime(item.created_at)}
                  </span>
                </div>

                {item.description && (
                  <p>{item.description}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
