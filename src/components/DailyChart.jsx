import React, { useState } from "react";

export function DailyChart({ data = [], metric = "videos" }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const getPair = (day) => {
    if (metric === "logins") {
      return {
        primary: Number(day.logins || 0),
        secondary: Number(day.failedLogins || 0),
        primaryLabel: "Đăng nhập thành công",
        secondaryLabel: "Thất bại / bị chặn",
      };
    }
    return {
      primary: Number(day.completed || 0),
      secondary: Number(day.failed || 0),
      primaryLabel: "Video thành công",
      secondaryLabel: "Lỗi / Hủy",
    };
  };

  const maxVal = Math.max(
    1,
    ...data.map((d) => {
      const p = getPair(d);
      return p.primary + p.secondary;
    }),
  );
  const labelEvery = data.length > 16 ? 3 : data.length > 10 ? 2 : 1;

  return (
    <div className="chart-wrap">
      <div className="chart-grid-bg">
        <div className="chart-y-ticks">
          <span>{maxVal}</span>
          <span>{Math.ceil(maxVal / 2)}</span>
          <span>0</span>
        </div>
        <div
          className="chart-bars"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, data.length)}, minmax(0, 1fr))` }}
        >
          {data.map((day, idx) => {
            const pair = getPair(day);
            const total = pair.primary + pair.secondary;
            const primaryH = total > 0 ? Math.round((pair.primary / maxVal) * 100) : 0;
            const secondaryH = total > 0 ? Math.round((pair.secondary / maxVal) * 100) : 0;
            const shortDate = day.date.slice(5).split("-").reverse().join("/");
            const showLabel = idx === 0 || idx === data.length - 1 || idx % labelEvery === 0;
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={day.date}
                className={`chart-col ${isHovered ? "hovered" : ""}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {isHovered ? (
                  <div className="chart-tooltip">
                    <strong>{day.date.split("-").reverse().join("/")}</strong>
                    <span>{pair.primaryLabel}: {pair.primary}</span>
                    <span>{pair.secondaryLabel}: {pair.secondary}</span>
                    {day.newUsers > 0 ? <span>Tài khoản mới: +{day.newUsers}</span> : null}
                  </div>
                ) : null}
                <div className="chart-col-count">{total > 0 && data.length <= 16 ? total : ""}</div>
                <div className="chart-bar-track">
                  <div className="chart-stack">
                    {pair.secondary > 0 ? (
                      <div className="bar-seg failed" style={{ height: `${Math.max(6, secondaryH)}%` }} />
                    ) : null}
                    {pair.primary > 0 ? (
                      <div
                        className={`bar-seg ${metric === "logins" ? "logins" : "completed"}`}
                        style={{ height: `${Math.max(8, primaryH)}%` }}
                      />
                    ) : null}
                  </div>
                </div>
                <div className="chart-col-label">{showLabel ? shortDate : ""}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="chart-legend">
        <span>
          <i className={`dot ${metric === "logins" ? "logins" : "completed"}`} />
          {metric === "logins" ? "Đăng nhập thành công" : "Video thành công"}
        </span>
        <span>
          <i className="dot failed" />
          {metric === "logins" ? "Thất bại / bị chặn" : "Lỗi / Hủy"}
        </span>
      </div>
    </div>
  );
}
