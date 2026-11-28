export function ActivityFeed() {
  return (
    <section className="card activity-card" id="activity">
      <div className="activity-header">
        <div>
          <p className="eyebrow">Device history</p>
          <h2>Recent activity</h2>
        </div>
      </div>
      <p className="activity-empty">No activity yet. Device events will appear here.</p>
    </section>
  );
}
