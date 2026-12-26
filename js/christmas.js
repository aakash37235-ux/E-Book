/*
 * Temporary Christmas Effects — Medhira E-Book Store (Issue #22)
 * --------------------------------------------------------------
 * Features:
 * - JavaScript <canvas> falling snow animation (non-blocking, pointer-events: none)
 *   Snowfall adapted from Akash's snowfall.html reference (Issue #26):
 *   70 flakes, fall speed set by flake size, gentle time-based sway,
 *   flakes wrap back to the top, opacity set by flake size, and a single
 *   still frame when reduced motion is preferred. (The "Type or hold to
 *   talk" bar from that file is not used.)
 * - Original festive SVG Santa & Snowman illustrations animated with GSAP 3
 *   on home (index.html), book page (book.html), seller dashboard (admin.html),
 *   and owner dashboard (owner.html)
 * - Small on/off switch saved in this browser (localStorage)
 *
 * Easy removal after Christmas:
 * Set ENABLE_CHRISTMAS_EFFECTS = false in js/common.js (or delete
 * js/christmas.js, css/christmas.css, and js/vendor/gsap.min.js).
 */

(function () {
  if (window.__medhiraChristmasInitialized) return;
  window.__medhiraChristmasInitialized = true;

  const CHRISTMAS_PREF_KEY = "medhira_christmas_enabled_v1";
  const CHARACTER_PAGES = ["", "index.html", "book.html", "admin.html", "owner.html"];

  function readChristmasPref() {
    try {
      const raw = window.localStorage.getItem(CHRISTMAS_PREF_KEY);
      if (raw === null) return true;
      return raw === "1" || raw === "true";
    } catch (e) {
      return true;
    }
  }

  function saveChristmasPref(enabled) {
    try {
      window.localStorage.setItem(CHRISTMAS_PREF_KEY, enabled ? "1" : "0");
    } catch (e) {
      // Safe no-op if browser storage is blocked
    }
  }

  function getCurrentPageName() {
    const path = String(window.location.pathname || "");
    const idx = path.lastIndexOf("/");
    return (idx >= 0 ? path.slice(idx + 1) : path).toLowerCase();
  }

  function shouldShowCharacters() {
    const page = getCurrentPageName();
    return CHARACTER_PAGES.indexOf(page) !== -1;
  }

  function getSantaSvg() {
    return (
      '<svg viewBox="0 0 110 124" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Waving Santa illustration">' +
        '<g class="santa-body">' +
          /* Little boots */
          '<ellipse cx="42" cy="113" rx="11" ry="6" fill="#2c221e"/>' +
          '<ellipse cx="68" cy="113" rx="11" ry="6" fill="#2c221e"/>' +
          /* Coat body */
          '<path d="M27 72 C24 94 27 109 55 109 C83 109 86 94 83 72 Z" fill="#c0392b"/>' +
          /* White coat trim */
          '<rect x="26" y="102" width="58" height="8" rx="4" fill="#fffaf3"/>' +
          '<rect x="51" y="72" width="8" height="32" rx="3" fill="#fffaf3"/>' +
          /* Belt + buckle */
          '<rect x="27" y="88" width="56" height="7" rx="2" fill="#2c221e"/>' +
          '<rect x="48" y="86.5" width="14" height="10" rx="2" fill="#f1c40f" stroke="#2c221e" stroke-width="1.5"/>' +
          /* Left resting arm */
          '<path d="M29 76 C17 82 14 91 18 96" fill="none" stroke="#c0392b" stroke-width="11" stroke-linecap="round"/>' +
          '<circle cx="18" cy="96" r="6" fill="#fffaf3"/>' +
          /* Right waving arm */
          '<g class="santa-arm">' +
            '<path d="M80 76 C93 68 98 55 96 42" fill="none" stroke="#c0392b" stroke-width="11" stroke-linecap="round"/>' +
            '<circle cx="96" cy="41" r="6.5" fill="#fffaf3"/>' +
          '</g>' +
          /* Face */
          '<circle cx="55" cy="49" r="21" fill="#f6c7a8"/>' +
          /* Rosy cheeks */
          '<circle cx="44" cy="51" r="4" fill="#e89a8c" opacity="0.65"/>' +
          '<circle cx="66" cy="51" r="4" fill="#e89a8c" opacity="0.65"/>' +
          /* Eyes */
          '<circle cx="48" cy="44" r="2.4" fill="#2c221e"/>' +
          '<circle cx="62" cy="44" r="2.4" fill="#2c221e"/>' +
          /* Fluffy beard & mustache */
          '<path d="M34 52 C33 73 43 82 55 82 C67 82 77 73 76 52 C69 57 62 59 55 59 C48 59 41 57 34 52 Z" fill="#fffaf3"/>' +
          '<path d="M55 52 C48 49 41 53 40 57 C45 59 52 57 55 54 C58 57 65 59 70 57 C69 53 62 49 55 52 Z" fill="#ffffff"/>' +
          /* Nose */
          '<circle cx="55" cy="50" r="3.6" fill="#d97b66"/>' +
          /* Red hat */
          '<path d="M32 37 C34 15 56 8 76 20 C84 25 89 31 92 37 C84 36 80 35 76 37 Z" fill="#c0392b"/>' +
          /* Hat white brim */
          '<rect x="30" y="32" width="50" height="10" rx="5" fill="#fffaf3"/>' +
          /* Hat pom-pom */
          '<circle class="santa-pompom" cx="92" cy="36" r="6.5" fill="#fffaf3"/>' +
        '</g>' +
      '</svg>'
    );
  }

  function getSnowmanSvg() {
    return (
      '<svg viewBox="0 0 110 128" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cheerful snowman illustration">' +
        '<g class="snowman-body">' +
          /* Left twig arm */
          '<g class="snowman-arm-left">' +
            '<path d="M32 69 L11 54 M19 60 L16 49 M17 58 L7 59" stroke="#6b4423" stroke-width="3.2" stroke-linecap="round"/>' +
          '</g>' +
          /* Right waving twig arm */
          '<g class="snowman-arm-right">' +
            '<path d="M78 69 L98 48 M91 55 L97 58 M92 54 L92 43" stroke="#6b4423" stroke-width="3.2" stroke-linecap="round"/>' +
          '</g>' +
          /* Bottom snowball */
          '<ellipse cx="55" cy="96" rx="28" ry="23" fill="#fffdf9" stroke="#d9e4ec" stroke-width="2"/>' +
          /* Coal buttons */
          '<circle cx="55" cy="86" r="2.8" fill="#2c2623"/>' +
          '<circle cx="55" cy="97" r="2.8" fill="#2c2623"/>' +
          '<circle cx="55" cy="108" r="2.8" fill="#2c2623"/>' +
          /* Middle snowball */
          '<circle cx="55" cy="66" r="20" fill="#ffffff" stroke="#d9e4ec" stroke-width="2"/>' +
          /* Scarf */
          '<rect x="35" y="54" width="40" height="8.5" rx="4" fill="#c0392b"/>' +
          '<g class="snowman-scarf-tail">' +
            '<path d="M62 60 L72 78 L64 81 L56 62 Z" fill="#c0392b"/>' +
            '<path d="M58 67 L66 64 M61 74 L69 71" stroke="#f7d794" stroke-width="2"/>' +
          '</g>' +
          /* Head */
          '<circle cx="55" cy="39" r="16.5" fill="#ffffff" stroke="#d9e4ec" stroke-width="2"/>' +
          /* Rosy cheeks */
          '<circle cx="46" cy="43" r="3" fill="#e89a8c" opacity="0.55"/>' +
          '<circle cx="64" cy="43" r="3" fill="#e89a8c" opacity="0.55"/>' +
          /* Eyes */
          '<circle cx="49.5" cy="35.5" r="2.2" fill="#2c2623"/>' +
          '<circle cx="60.5" cy="35.5" r="2.2" fill="#2c2623"/>' +
          /* Carrot nose */
          '<polygon points="55,39 71,42 55,45" fill="#e67e22"/>' +
          /* Coal smile */
          '<circle cx="49" cy="47.5" r="1.4" fill="#2c2623"/>' +
          '<circle cx="53" cy="49.5" r="1.4" fill="#2c2623"/>' +
          '<circle cx="57" cy="49.5" r="1.4" fill="#2c2623"/>' +
          '<circle cx="61" cy="47.5" r="1.4" fill="#2c2623"/>' +
          /* Top hat */
          '<rect x="34" y="21" width="42" height="5.5" rx="2.5" fill="#2c2623"/>' +
          '<rect x="42" y="5" width="26" height="17" rx="3" fill="#2c2623"/>' +
          '<rect x="42" y="16" width="26" height="4" fill="#c0392b"/>' +
          /* Holly berry */
          '<circle cx="45" cy="18" r="2.5" fill="#2e7d5b"/>' +
          '<circle cx="48" cy="18.5" r="1.8" fill="#e74c3c"/>' +
        '</g>' +
      '</svg>'
    );
  }

  /* ---------- Canvas Falling Snow Engine ---------- */

  function createSnowController(canvas) {
    const ctx = canvas.getContext("2d");
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let flakes = [];
    let rafId = null;
    let width = 0;
    let height = 0;
    let active = false;

    // Akash's snowfall approach: 70 flakes, each with a random size;
    // bigger flakes fall faster and look more opaque.
    function makeFlake(randomY) {
      return {
        x: Math.random() * (width || 1200),
        y: randomY ? Math.random() * (height || 800) : -5,
        r: Math.random() * 2 + 0.8,
        phase: Math.random() * Math.PI * 2
      };
    }

    function buildFlakes() {
      flakes = [];
      for (let i = 0; i < 70; i++) {
        flakes.push(makeFlake(true));
      }
    }

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      if (flakes.length !== 70) buildFlakes();
    }

    function drawFrame(t) {
      if (!ctx || !active) return;
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!reducedMotion) {
          f.y += f.r * 0.3; // Bigger flakes fall faster
          f.x += Math.sin(t / 1200 + f.phase) * 0.25; // Gentle sway
          if (f.y > height + 5) {
            f.y = -5;
            f.x = Math.random() * width;
          }
          if (f.x > width + 10) f.x = -8;
          if (f.x < -10) f.x = width + 8;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        // Opacity set by flake size, as in Akash's snowfall code
        ctx.fillStyle = "rgba(255, 255, 255, " + (0.3 + f.r / 5).toFixed(2) + ")";
        ctx.fill();
        // Subtle cool-tinted outer edge keeps flakes visible on Medhira's warm cream background
        ctx.strokeStyle = "rgba(154, 184, 210, 0.4)";
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
      // Reduced motion: draw one still frame and stop — no animation loop
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    }

    function start() {
      if (active || !ctx) return;
      resize();
      active = true;
      drawFrame(0);
    }

    function stop() {
      active = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (ctx) {
        ctx.clearRect(0, 0, width, height);
      }
    }

    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", function () {
      if (!active) return;
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (!reducedMotion && !rafId) {
        drawFrame(0);
      }
    });

    return { start: start, stop: stop };
  }

  /* ---------- GSAP Character Animations ---------- */

  function createCharacterAnimator(santaEl, snowmanEl) {
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tweens = [];

    function initGsap() {
      if (reducedMotion || !window.gsap || (!santaEl && !snowmanEl)) {
        document.body.classList.add("christmas-css-fallback");
        return false;
      }
      document.body.classList.remove("christmas-css-fallback");
      const gsap = window.gsap;

      if (santaEl) {
        const body = santaEl.querySelector(".santa-body");
        const arm = santaEl.querySelector(".santa-arm");
        const pom = santaEl.querySelector(".santa-pompom");
        if (body) {
          tweens.push(gsap.to(body, { y: -6, duration: 2.2, ease: "sine.inOut", repeat: -1, yoyo: true }));
        }
        if (arm) {
          tweens.push(gsap.to(arm, { rotation: 16, transformOrigin: "80px 76px", duration: 0.75, ease: "sine.inOut", repeat: -1, yoyo: true }));
        }
        if (pom) {
          tweens.push(gsap.to(pom, { y: 2.5, duration: 1.1, ease: "sine.inOut", repeat: -1, yoyo: true }));
        }
      }

      if (snowmanEl) {
        const body = snowmanEl.querySelector(".snowman-body");
        const scarf = snowmanEl.querySelector(".snowman-scarf-tail");
        const armR = snowmanEl.querySelector(".snowman-arm-right");
        if (body) {
          tweens.push(gsap.to(body, { rotation: 3.5, transformOrigin: "55px 115px", duration: 2.1, ease: "sine.inOut", repeat: -1, yoyo: true }));
        }
        if (scarf) {
          tweens.push(gsap.to(scarf, { rotation: -12, transformOrigin: "61px 60px", duration: 1.0, ease: "sine.inOut", repeat: -1, yoyo: true }));
        }
        if (armR) {
          tweens.push(gsap.to(armR, { rotation: -14, transformOrigin: "78px 69px", duration: 0.9, ease: "sine.inOut", repeat: -1, yoyo: true }));
        }
      }
      return true;
    }

    initGsap();

    return {
      play: function () {
        if (!tweens.length && window.gsap) initGsap();
        tweens.forEach(function (t) { t.play(); });
      },
      pause: function () {
        tweens.forEach(function (t) { t.pause(); });
      },
      hasGsap: function () {
        return tweens.length > 0;
      }
    };
  }

  /* ---------- Mount Festive UI ---------- */

  function mount() {
    if (!document.body) return;

    // 1. Canvas snow (site-wide, non-blocking)
    const canvas = document.createElement("canvas");
    canvas.id = "sky";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);

    // 2. Toggle button
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.id = "christmas-toggle-btn";
    toggleBtn.className = "christmas-toggle-btn";
    toggleBtn.setAttribute("aria-label", "Toggle Christmas snow and festive decorations");

    // 3. Inline festive banner with Santa & Snowman on Home, Book, Seller Dashboard, and Owner Dashboard
    // (Zero overlap with headings, search bars, tabs, or buttons on desktop or mobile!)
    let santaEl = null;
    let snowmanEl = null;
    if (shouldShowCharacters()) {
      const banner = document.createElement("section");
      banner.id = "christmas-banner";
      banner.className = "christmas-banner";
      banner.setAttribute("aria-label", "Christmas greeting");

      const inner = document.createElement("div");
      inner.className = "christmas-banner-inner";

      santaEl = document.createElement("div");
      santaEl.id = "christmas-santa";
      santaEl.className = "christmas-character christmas-santa";
      santaEl.setAttribute("aria-hidden", "true");
      santaEl.innerHTML = getSantaSvg();

      const copy = document.createElement("div");
      copy.className = "christmas-banner-copy";
      copy.innerHTML =
        '<p class="christmas-banner-title">Merry Christmas from Medhira</p>' +
        '<p class="christmas-banner-sub">Wishing happy holidays to all our readers and independent sellers.</p>';

      snowmanEl = document.createElement("div");
      snowmanEl.id = "christmas-snowman";
      snowmanEl.className = "christmas-character christmas-snowman";
      snowmanEl.setAttribute("aria-hidden", "true");
      snowmanEl.innerHTML = getSnowmanSvg();

      inner.appendChild(santaEl);
      inner.appendChild(copy);
      inner.appendChild(toggleBtn);
      inner.appendChild(snowmanEl);
      banner.appendChild(inner);

      const header = document.getElementById("site-header");
      if (header && header.parentNode) {
        header.parentNode.insertBefore(banner, header.nextSibling);
      } else {
        document.body.insertBefore(banner, document.body.firstChild);
      }
    } else {
      toggleBtn.classList.add("is-floating");
      document.body.appendChild(toggleBtn);
    }

    const snow = createSnowController(canvas);
    const animator = createCharacterAnimator(santaEl, snowmanEl);

    function applyState(enabled) {
      document.body.classList.toggle("is-christmas-off", !enabled);
      toggleBtn.setAttribute("aria-pressed", enabled ? "true" : "false");
      toggleBtn.innerHTML =
        '<span class="christmas-toggle-dot" aria-hidden="true"></span>' +
        '<span>Snow: ' + (enabled ? "On" : "Off") + '</span>';

      if (enabled) {
        snow.start();
        animator.play();
      } else {
        snow.stop();
        animator.pause();
      }
    }

    let enabled = readChristmasPref();
    applyState(enabled);

    toggleBtn.addEventListener("click", function () {
      enabled = !enabled;
      saveChristmasPref(enabled);
      applyState(enabled);
    });

    // Expose tiny helper for quick verification
    window.__medhiraChristmas = {
      isEnabled: function () { return enabled; },
      hasGsap: function () { return animator.hasGsap(); },
      setEnabled: function (val) {
        enabled = Boolean(val);
        saveChristmasPref(enabled);
        applyState(enabled);
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
