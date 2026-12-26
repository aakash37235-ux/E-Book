import React, { useEffect } from "react";
import { Link } from "react-router-dom";

export function ComingSoonPage({ title, desc }) {
  useEffect(() => {
    document.title = `${title} — Medhira E-Book Store`;
  }, [title]);

  return (
    <div className="container" style={{ padding: "48px 20px" }}>
      <div className="empty-state">
        <span className="sample-badge" style={{ marginBottom: 12 }}>Coming in Phase 3</span>
        <h1>{title}</h1>
        <p>{desc}</p>
        <p style={{ fontSize: "0.9rem", color: "var(--ink-muted)" }}>
          The live plain-HTML dashboards stay active until Phase 3 is finished, reviewed, and tested.
        </p>
        <Link to="/" className="btn btn-primary">Back to Home</Link>
      </div>
    </div>
  );
}
