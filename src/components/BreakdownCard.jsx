import React from "react";
import { fmtNumber } from "../utils/format.js";

export function BreakdownCard({ title, subtitle, items = [], tone = "blue" }) {
  const total = Math.max(
    1,
    items.reduce((acc, item) => acc + Number(item.count || 0), 0),
  );
  const sumReal = items.reduce((acc, item) => acc + Number(item.count || 0), 0);

  return (
    <div className="breakdown-block">
      <div className="breakdown-head">
        <strong>{title}</strong>
        {subtitle ? <span>{subtitle}</span> : null}
      </div>
      {sumReal === 0 ? (
        <div className="breakdown-empty">Chưa có video hoàn thành để phân tích.</div>
      ) : (
        <div className="breakdown-list">
          {items.map((item) => {
            const pct = Math.round((Number(item.count || 0) / total) * 100);
            return (
              <div key={item.key} className="breakdown-row">
                <div className="breakdown-meta">
                  <span className="breakdown-label">{item.label || item.key}</span>
                  <span className="breakdown-val">
                    <strong>{fmtNumber(item.count)}</strong> ({pct}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className={`progress-fill tone-${tone}`}
                    style={{ width: `${Math.max(item.count > 0 ? 4 : 0, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
