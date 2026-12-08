import React from "react";

export function StatCard({ title, value, subtitle, trend, icon: Icon, tone = "blue" }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span className="stat-title">{title}</span>
        {Icon ? (
          <div className={`stat-icon tone-${tone}`}>
            <Icon size={18} />
          </div>
        ) : null}
      </div>
      <div className="stat-value-row">
        <div className="stat-value">{value}</div>
        {trend ? <span className={`stat-trend tone-${tone}`}>{trend}</span> : null}
      </div>
      {subtitle ? <div className="stat-sub">{subtitle}</div> : null}
    </div>
  );
}
