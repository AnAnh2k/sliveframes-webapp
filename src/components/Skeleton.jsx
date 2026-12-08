import React from "react";

export function StatGridSkeleton({ count = 4 }) {
  return (
    <section className="stats-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="stat-card">
          <div className="skel skel-line short" />
          <div className="skel skel-value" />
          <div className="skel skel-line medium" />
        </div>
      ))}
    </section>
  );
}

export function TableRowsSkeleton({ cols = 6, rows = 6 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r}>
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c}>
              <div className={`skel skel-line ${c === 0 ? "long" : "medium"}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
