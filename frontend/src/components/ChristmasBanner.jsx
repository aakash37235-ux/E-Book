import React, { useEffect, useRef, useState } from "react";
import { ENABLE_CHRISTMAS_EFFECTS } from "../config";

const SNOW_KEY = "medhira_snow_enabled_v1";

export function ChristmasBanner() {
  const [snowOn, setSnowOn] = useState(() => {
    try {
      const saved = window.localStorage.getItem(SNOW_KEY);
      if (saved === "0") return false;
    } catch {
      // Ignore blocked storage
    }
    return true;
  });
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!ENABLE_CHRISTMAS_EFFECTS || !snowOn) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    const flakes = Array.from({ length: 42 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1.4 + Math.random() * 2.2,
      vy: 0.4 + Math.random() * 0.7,
      vx: -0.25 + Math.random() * 0.5,
      a: 0.3 + Math.random() * 0.5,
    }));

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx;
        if (f.y > canvas.height + 6) {
          f.y = -6;
          f.x = Math.random() * canvas.width;
        }
        if (f.x < -6) f.x = canvas.width + 6;
        if (f.x > canvas.width + 6) f.x = -6;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.a})`;
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [snowOn]);

  if (!ENABLE_CHRISTMAS_EFFECTS) return null;

  const toggleSnow = () => {
    setSnowOn((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SNOW_KEY, next ? "1" : "0");
      } catch {
        // Ignore blocked storage
      }
      return next;
    });
  };

  return (
    <>
      {snowOn && <canvas ref={canvasRef} className="snow-canvas" aria-hidden="true" />}
      <div className="container">
        <div className="xmas-banner" role="note">
          <span>
            <strong>Merry Christmas from Medhira</strong> — Wishing happy holidays to our readers and sellers.
          </span>
          <button type="button" className="snow-toggle-btn" onClick={toggleSnow}>
            {snowOn ? "Snow: On" : "Snow: Off"}
          </button>
        </div>
      </div>
    </>
  );
}
