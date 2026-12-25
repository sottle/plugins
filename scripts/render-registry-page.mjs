/**
 * Renders the static Registry showcase (`dist/index.html`) for https://sottle.app/plugins/
 * in Sottle's monochrome anodized obsidian/silver + signal-only emerald design language.
 */
export function renderRegistryPageHTML(registry) {
  const safeJson = JSON.stringify(registry).replace(/</g, "\\u003c");
  const totalCount = registry.plugins.length;
  const officialCount = registry.plugins.filter((p) => p.official).length;
  const communityCount = totalCount - officialCount;

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Sottle Plugin Registry — On-demand sources for your local memory</title>
  <meta name="description" content="Official and community source plugins for Sottle macOS, distributed with strict SHA-256 verification and zero-restart hot-reload." />
  <style>
    :root {
      --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "PingFang SC", "Helvetica Neue", sans-serif;
      --font-display: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "PingFang SC", sans-serif;
      --font-mono: "SF Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      --ease: cubic-bezier(0.2, 0.8, 0.2, 1);
      --radius-sm: 6px;
      --radius-md: 10px;
      --radius-lg: 14px;
    }

    [data-theme="dark"] {
      --bg-canvas: #0d0e11;
      --bg-surface: #15171c;
      --bg-surface-hover: #1b1e25;
      --bg-subtle: rgba(255, 255, 255, 0.045);
      --bg-subtle-hover: rgba(255, 255, 255, 0.08);
      --bg-active: rgba(255, 255, 255, 0.095);
      --bg-nav: rgba(13, 14, 17, 0.84);
      --border: rgba(255, 255, 255, 0.08);
      --border-strong: rgba(255, 255, 255, 0.16);
      --border-specular: rgba(255, 255, 255, 0.22);
      --text-primary: #eceef2;
      --text-secondary: #989da9;
      --text-muted: #636875;
      --status-green: #32d74b;
      --status-green-text: #32d74b;
      --status-green-bg: rgba(50, 215, 75, 0.09);
      --status-green-border: rgba(50, 215, 75, 0.34);
      --shadow-card: 0 1px 2px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.04);
      --shadow-card-hover: 0 14px 34px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }

    [data-theme="light"] {
      --bg-canvas: #fafafb;
      --bg-surface: #ffffff;
      --bg-surface-hover: #ffffff;
      --bg-subtle: rgba(15, 20, 30, 0.038);
      --bg-subtle-hover: rgba(15, 20, 30, 0.068);
      --bg-active: rgba(15, 20, 30, 0.075);
      --bg-nav: rgba(250, 250, 251, 0.88);
      --border: rgba(15, 20, 30, 0.09);
      --border-strong: rgba(15, 20, 30, 0.165);
      --border-specular: rgba(255, 255, 255, 0.96);
      --text-primary: #111318;
      --text-secondary: #4a505e;
      --text-muted: #687080;
      --status-green: #189a3e;
      --status-green-text: #117c31;
      --status-green-bg: rgba(24, 154, 62, 0.08);
      --status-green-border: rgba(24, 154, 62, 0.34);
      --shadow-card: 0 1px 2px rgba(15, 20, 30, 0.045), 0 6px 18px rgba(15, 20, 30, 0.032);
      --shadow-card-hover: 0 14px 32px rgba(15, 20, 30, 0.085);
    }

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    html {
      background: var(--bg-canvas);
      color: var(--text-primary);
      font-family: var(--font-sans);
      font-size: 14px;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }

    body {
      min-height: 100vh;
      background: var(--bg-canvas);
      color: var(--text-primary);
      overflow-x: hidden;
      position: relative;
      transition: background 180ms var(--ease), color 180ms var(--ease);
    }

    /* Subtle top chamber atmosphere matching sottle.app */
    .ambient-bg {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      background:
        radial-gradient(ellipse 64% 46% at 68% 0%, rgba(50, 215, 75, 0.095) 0%, rgba(50, 215, 75, 0.025) 45%, transparent 74%),
        radial-gradient(ellipse 84% 56% at 34% -8%, rgba(74, 88, 120, 0.22) 0%, transparent 72%);
    }
    [data-theme="light"] .ambient-bg {
      background:
        radial-gradient(ellipse 62% 44% at 68% 0%, rgba(24, 168, 72, 0.07) 0%, transparent 70%),
        radial-gradient(ellipse 84% 52% at 34% -10%, rgba(215, 228, 248, 0.42) 0%, transparent 72%);
    }

    a { color: inherit; text-decoration: none; }
    button, input { font-family: inherit; color: inherit; background: none; border: none; outline: none; }
    button { cursor: pointer; }
    .mono { font-family: var(--font-mono); }

    .container {
      width: 100%;
      max-width: 1080px;
      margin: 0 auto;
      padding: 0 28px;
      position: relative;
      z-index: 2;
    }

    /* Floating Minimal Navigation */
    .site-nav {
      position: sticky;
      top: 0;
      z-index: 40;
      height: 56px;
      background: var(--bg-nav);
      border-bottom: 1px solid var(--border);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
    }
    .nav-inner {
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .brand-group {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .brand-link {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      font-family: var(--font-display);
      font-size: 14.5px;
      font-weight: 600;
      letter-spacing: -0.02em;
      color: var(--text-primary);
      flex-shrink: 0;
    }
    .brand-icon {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-strong);
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .brand-slash {
      color: var(--text-muted);
      font-family: var(--font-mono);
      font-size: 12px;
    }
    .brand-sub {
      font-family: var(--font-mono);
      font-size: 11.5px;
      color: var(--text-secondary);
      white-space: nowrap;
    }

    .nav-actions {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-shrink: 0;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 30px;
      padding: 0 11px;
      border-radius: var(--radius-sm);
      font-size: 12px;
      font-weight: 500;
      white-space: nowrap;
      color: var(--text-secondary);
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      transition: background 140ms var(--ease), border-color 140ms var(--ease), color 140ms var(--ease);
    }
    .btn:hover {
      background: var(--bg-subtle-hover);
      border-color: var(--border-strong);
      color: var(--text-primary);
    }
    .btn.sm { height: 26px; padding: 0 9px; font-size: 11px; }
    .btn.prominent {
      background: var(--text-primary);
      color: var(--bg-canvas);
      border-color: transparent;
      font-weight: 600;
    }
    .btn.prominent:hover { opacity: 0.9; color: var(--bg-canvas); }

    .segmented {
      display: inline-flex;
      align-items: center;
      padding: 2px;
      border-radius: var(--radius-sm);
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      gap: 1px;
    }
    .segmented button {
      height: 22px;
      padding: 0 8px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 500;
      color: var(--text-muted);
      white-space: nowrap;
      transition: background 120ms, color 120ms;
    }
    .segmented button.active {
      background: var(--bg-active);
      color: var(--text-primary);
    }
    [data-theme="light"] .segmented button.active {
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(15, 20, 30, 0.1);
    }

    /* Hero */
    .hero {
      padding: 58px 0 34px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      width: fit-content;
      font-family: var(--font-mono);
      font-size: 10.5px;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--text-muted);
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
    }
    .hero-title {
      font-family: var(--font-display);
      font-size: clamp(28px, 4vw, 42px);
      font-weight: 600;
      line-height: 1.12;
      letter-spacing: -0.034em;
      color: var(--text-primary);
      max-width: 720px;
      text-wrap: balance;
    }
    .hero-desc {
      font-size: 15px;
      line-height: 1.62;
      color: var(--text-secondary);
      max-width: 660px;
    }
    .hero-meta-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px 20px;
      margin-top: 6px;
      font-family: var(--font-mono);
      font-size: 11.5px;
      color: var(--text-muted);
    }
    .hero-meta-row strong { color: var(--text-primary); font-weight: 500; }
    .dot-green {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--status-green);
      display: inline-block;
      box-shadow: 0 0 7px rgba(50, 215, 75, 0.4);
    }

    /* Filter Toolbar */
    .filter-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 12px 14px;
      margin-bottom: 18px;
      border-radius: var(--radius-md);
      background: var(--bg-surface);
      border: 1px solid var(--border);
      box-shadow: var(--shadow-card);
    }
    .search-box {
      position: relative;
      display: flex;
      align-items: center;
      flex: 1 1 260px;
      min-width: 200px;
      height: 34px;
      padding: 0 10px;
      gap: 8px;
      border-radius: 7px;
      background: var(--bg-canvas);
      border: 1px solid var(--border-strong);
      transition: border-color 140ms var(--ease);
    }
    .search-box:focus-within { border-color: var(--text-secondary); }
    .search-box svg { color: var(--text-muted); flex-shrink: 0; }
    .search-box input {
      width: 100%;
      font-size: 13px;
      color: var(--text-primary);
    }
    .search-box input::placeholder { color: var(--text-muted); }
    .kbd {
      font-family: var(--font-mono);
      font-size: 10px;
      padding: 1.5px 5px;
      border-radius: 4px;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      color: var(--text-muted);
      flex-shrink: 0;
    }

    .filter-controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .cat-pills {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
    }
    .cat-pill {
      height: 26px;
      padding: 0 9px;
      border-radius: 6px;
      font-size: 11.5px;
      font-weight: 500;
      color: var(--text-secondary);
      border: 1px solid transparent;
      transition: background 120ms, color 120ms, border-color 120ms;
    }
    .cat-pill:hover { background: var(--bg-subtle-hover); color: var(--text-primary); }
    .cat-pill.active {
      background: var(--bg-active);
      border-color: var(--border-strong);
      color: var(--text-primary);
    }

    .results-status {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--text-muted);
    }

    /* Plugin Cards Grid */
    .plugin-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }

    .plugin-card {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 20px;
      border-radius: var(--radius-lg);
      background: var(--bg-surface);
      border: 1px solid var(--border);
      box-shadow: var(--shadow-card);
      transition: border-color 180ms var(--ease), transform 180ms var(--ease), box-shadow 180ms var(--ease), background 180ms var(--ease);
    }
    .plugin-card:hover {
      background: var(--bg-surface-hover);
      border-color: var(--border-strong);
      transform: translateY(-2px);
      box-shadow: var(--shadow-card-hover);
    }

    .card-head {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }
    .card-icon {
      width: 38px;
      height: 38px;
      border-radius: 9px;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--bg-subtle);
      border: 1px solid var(--border-strong);
      color: var(--text-primary);
    }
    .card-icon.is-official {
      background: var(--status-green-bg);
      border-color: var(--status-green-border);
    }
    .card-title-block {
      flex: 1;
      min-width: 0;
    }
    .card-title-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 7px;
    }
    .card-name {
      font-family: var(--font-display);
      font-size: 16px;
      font-weight: 600;
      letter-spacing: -0.02em;
      color: var(--text-primary);
    }
    .ver-chip {
      font-family: var(--font-mono);
      font-size: 10.5px;
      color: var(--text-muted);
      padding: 1.5px 6px;
      border-radius: 5px;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
    }
    .tier-badge {
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 500;
      padding: 2px 7px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--bg-subtle);
      color: var(--text-secondary);
    }
    .tier-badge.official {
      border-color: var(--status-green-border);
      background: var(--status-green-bg);
      color: var(--status-green-text);
    }

    .card-id-row {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-top: 3px;
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--text-muted);
    }
    .copy-mini {
      font-family: var(--font-mono);
      font-size: 10px;
      color: var(--text-muted);
      padding: 1px 5px;
      border-radius: 4px;
      border: 1px solid transparent;
      transition: background 120ms, color 120ms, border-color 120ms;
    }
    .copy-mini:hover {
      background: var(--bg-subtle-hover);
      border-color: var(--border);
      color: var(--text-primary);
    }

    .card-desc {
      font-size: 13.5px;
      line-height: 1.58;
      color: var(--text-secondary);
    }

    .card-perms {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-family: var(--font-mono);
      font-size: 10.5px;
      color: var(--text-muted);
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      padding: 2.5px 7px;
      border-radius: 5px;
      white-space: nowrap;
    }

    .card-foot {
      margin-top: auto;
      padding-top: 12px;
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
    }
    .sha-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-family: var(--font-mono);
      font-size: 10.5px;
      color: var(--text-muted);
      padding: 3px 7px;
      border-radius: 5px;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      transition: color 130ms, border-color 130ms;
    }
    .sha-btn:hover { color: var(--text-primary); border-color: var(--border-strong); }
    .card-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .empty-state {
      grid-column: 1 / -1;
      padding: 46px 24px;
      text-align: center;
      border-radius: var(--radius-lg);
      background: var(--bg-surface);
      border: 1px dashed var(--border-strong);
      color: var(--text-secondary);
    }
    .empty-state p { margin-top: 6px; font-size: 12.5px; color: var(--text-muted); }

    /* Submit CTA Card */
    .submit-card {
      margin-top: 28px;
      padding: 22px 24px;
      border-radius: var(--radius-lg);
      background: var(--bg-surface);
      border: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }
    .submit-card h2 {
      font-family: var(--font-display);
      font-size: 16px;
      font-weight: 600;
      letter-spacing: -0.02em;
      margin-bottom: 4px;
    }
    .submit-card p {
      font-size: 13px;
      color: var(--text-secondary);
      max-width: 600px;
    }

    .site-footer {
      margin-top: 52px;
      padding: 24px 0 42px;
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 12px;
      color: var(--text-muted);
    }
    .footer-links {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      font-family: var(--font-mono);
      font-size: 11px;
    }
    .footer-links a { color: var(--text-secondary); }
    .footer-links a:hover { color: var(--text-primary); }

    .toast {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 80;
      padding: 8px 14px;
      border-radius: 8px;
      background: var(--bg-surface);
      border: 1px solid var(--border-strong);
      color: var(--text-primary);
      font-size: 12px;
      font-weight: 500;
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
      opacity: 0;
      transform: translateY(8px);
      pointer-events: none;
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      max-width: calc(100vw - 32px);
      transition: opacity 150ms var(--ease), transform 150ms var(--ease);
    }
    .toast.show { opacity: 1; transform: translateY(0); pointer-events: auto; }
    .toast-sep { color: var(--text-muted); }
    .toast a {
      color: var(--text-secondary);
      text-decoration: underline;
      text-underline-offset: 2px;
      font-weight: 500;
    }
    .toast a:hover { color: var(--text-primary); }

    @media (max-width: 780px) {
      .plugin-grid { grid-template-columns: 1fr; }
      .nav-hide-sm { display: none; }
    }
    @media (max-width: 560px) {
      .container { padding: 0 16px; }
      .hero { padding: 38px 0 24px; }
      .brand-sub { display: none; }
      .brand-slash { display: none; }
    }
  </style>
</head>
<body>
  <div class="ambient-bg" aria-hidden="true"></div>

  <header class="site-nav">
    <div class="container nav-inner">
      <div class="brand-group">
        <a class="brand-link" href="https://sottle.app">
          <span class="brand-icon" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 64 64" fill="none">
              <path d="M25.5 22 V26.5 L15 38 V49.5 A7 7 0 0 0 22 56.5 H42 A7 7 0 0 0 49 49.5 V38 L38.5 26.5 V22" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M24 47.5 L32 40.5 L40 47.5" stroke="currentColor" stroke-opacity="0.46" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
              <circle cx="24" cy="47.5" r="3.1" fill="currentColor" />
              <circle cx="32" cy="40.5" r="3.3" fill="currentColor" />
              <circle cx="40" cy="47.5" r="3.1" fill="currentColor" />
              <path d="M 32 5.3 Q 33.9 11.6 40.2 13.5 Q 33.9 15.4 32 21.7 Q 30.1 15.4 23.8 13.5 Q 30.1 11.6 32 5.3 Z" fill="var(--status-green)" />
              <circle cx="43.8" cy="10.5" r="2.75" fill="var(--status-green)" />
            </svg>
          </span>
          <span>Sottle</span>
        </a>
        <span class="brand-slash">/</span>
        <span class="brand-sub">Plugin Registry</span>
      </div>

      <div class="nav-actions">
        <a class="btn sm nav-hide-sm mono" href="./registry.json">registry.json</a>
        <a class="btn sm nav-hide-sm" href="https://sottle.app/docs?doc=plugin-sdk">Developer Guide</a>
        <div class="segmented" role="group" aria-label="Theme">
          <button type="button" data-theme-btn="dark" class="active" title="Dark Mode">Dark</button>
          <button type="button" data-theme-btn="light" title="Light Mode">Light</button>
        </div>
        <a class="btn sm prominent" href="https://sottle.app/download">Download Sottle</a>
      </div>
    </div>
  </header>

  <main class="container">
    <section class="hero">
      <div class="eyebrow">SOTTLE PLUGIN MARKETPLACE · SHA-256 VERIFIED</div>
      <h1 class="hero-title">On-demand sources for your local memory.</h1>
      <p class="hero-desc">
        Start with Sottle’s 6 built-in sources, then install official or community adapters right inside
        <strong>Settings → Plugins → Marketplace</strong>. Every archive is verified by SHA-256 before unpacking and hot-reloads with zero restart.
      </p>
      <div class="hero-meta-row">
        <span style="display:inline-flex;align-items:center;gap:6px"><span class="dot-green"></span><strong>${totalCount}</strong> verified plugin${totalCount === 1 ? "" : "s"}</span>
        <span><strong>${officialCount}</strong> Official · <strong>${communityCount}</strong> Community</span>
        <span>Index: <a href="./registry.json" style="text-decoration:underline;text-underline-offset:3px">registry.json</a></span>
      </div>
    </section>

    <section class="filter-bar" aria-label="Search and filter plugins">
      <label class="search-box">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
          <circle cx="7" cy="7" r="4.5" />
          <line x1="10.4" y1="10.4" x2="14" y2="14" />
        </svg>
        <input id="search-input" type="search" placeholder="Search by name, plugin ID, author, or network host…" autocomplete="off" />
        <span class="kbd">/</span>
      </label>

      <div class="filter-controls">
        <div class="segmented" role="group" aria-label="Provenance filter">
          <button type="button" data-tier="all" class="active">All</button>
          <button type="button" data-tier="official">Official</button>
          <button type="button" data-tier="community">Community</button>
        </div>
        <div class="cat-pills" id="category-pills" role="group" aria-label="Category filter"></div>
      </div>
    </section>

    <div class="results-status">
      <span id="results-count">Showing ${totalCount} of ${totalCount} plugins</span>
      <span id="generated-at">Updated ${registry.generatedAt.slice(0, 10)}</span>
    </div>

    <section class="plugin-grid" id="plugin-grid" aria-live="polite"></section>

    <section class="submit-card">
      <div>
        <h2>Build a custom source in 5 minutes</h2>
        <p>Write a single stateless TypeScript module with <span class="mono">@sottle/plugin-sdk</span>, test live via <strong>Load Local Folder…</strong>, and submit a PR to <span class="mono">sottle/plugins</span>.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn" href="https://sottle.app/docs?doc=plugin-sdk">Read Developer Guide</a>
        <a class="btn prominent" href="https://github.com/sottle/plugins" target="_blank" rel="noopener">Submit Plugin PR ↗</a>
      </div>
    </section>

    <footer class="site-footer">
      <span>Sottle · Local-first living memory for macOS &amp; every coding agent.</span>
      <div class="footer-links">
        <a href="https://sottle.app">Website</a>
        <a href="./registry.json">registry.json</a>
        <a href="https://github.com/sottle/plugins" target="_blank" rel="noopener">sottle/plugins</a>
        <a href="https://github.com/sottle/plugin-sdk" target="_blank" rel="noopener">@sottle/plugin-sdk</a>
      </div>
    </footer>
  </main>

  <div class="toast" id="toast"></div>

  <script>
    (() => {
      const REGISTRY = ${safeJson};
      const state = {
        query: "",
        tier: "all",
        category: "all",
        theme: (() => {
          try { return localStorage.getItem("sottle_registry_theme") || "dark"; } catch { return "dark"; }
        })()
      };

      const $ = (id) => document.getElementById(id);
      let toastTimer = null;
      function toast(msg, html, durationMs = 2000) {
        const el = $("toast");
        if (html) {
          el.innerHTML = html;
        } else {
          el.textContent = msg;
        }
        el.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove("show"), durationMs);
      }

      async function copyText(text, label) {
        try {
          await navigator.clipboard.writeText(text);
          toast(label || "Copied");
        } catch {
          toast("Copy failed");
        }
      }

      function esc(s) {
        return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      }

      function formatBytes(n) {
        if (!n || n <= 0) return "";
        if (n < 1024) return n + " B";
        if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
        return (n / (1024 * 1024)).toFixed(2) + " MB";
      }

      function pluginIconSVG(p) {
        const st = (p.sourceType || "").toLowerCase();
        if (st === "notion") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="2.5" y="2.5" width="17" height="17" rx="2.5"/><path d="M7.4 15.2V6.8l7.2 8.4V6.8" stroke-width="1.7" stroke-linecap="round"/></svg>';
        }
        if (st === "feishu") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3 5.2 L12.5 9.8 L19 4.5 L15.4 17.5 L7.2 14.2 Z" fill="currentColor" fill-opacity="0.1"/><path d="M3 5.2 L10.2 15.2 L19 4.5"/></svg>';
        }
        if (st === "raindrop") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M11 3.2C11 3.2 5.2 9.8 5.2 13.6a5.8 5.8 0 0 0 11.6 0C16.8 9.8 11 3.2 11 3.2Z" fill="currentColor" fill-opacity="0.1"/></svg>';
        }
        if (st === "instapaper") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><line x1="7.5" y1="4.5" x2="14.5" y2="4.5"/><line x1="11" y1="4.5" x2="11" y2="17.5"/><line x1="7.5" y1="17.5" x2="14.5" y2="17.5"/></svg>';
        }
        if (st === "zotero") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5h12L5 17.5h12"/></svg>';
        }
        if (st === "eagle") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="16" height="14" rx="2.5"/><circle cx="8" cy="9" r="1.4" fill="currentColor" stroke="none"/><path d="M4.5 16l4.2-4.2 3 2.8 2.8-3 3 4.4"/></svg>';
        }
        if (st === "x") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 4.2L17.8 17.8M17.8 4.2L4.2 17.8"/></svg>';
        }
        if (st === "rednote") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 4.2A2.2 2.2 0 0 1 6.7 2h10.8v15.5H6.7a2.2 2.2 0 0 0-2.2 2.2V4.2Z" fill="currentColor" fill-opacity="0.08"/><path d="M4.5 17.5A2.2 2.2 0 0 1 6.7 15.3h10.8"/><path d="M8.5 7h5.5M8.5 10.2h3.8"/></svg>';
        }
        if (p.kind === "capture") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7.5"/><circle cx="11" cy="11" r="2.6" fill="currentColor" fill-opacity="0.16"/><path d="M11 3.5v2.2M11 16.3v2.2M3.5 11h2.2M16.3 11h2.2"/></svg>';
        }
        if (p.kind === "view" || st === "view.wrapped") {
          return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 3l1.7 4.7L17.4 9.4l-4.7 1.7L11 15.8l-1.7-4.7-4.7-1.7 4.7-1.7Z" fill="currentColor" fill-opacity="0.12"/><path d="M16.8 14.8l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7Z"/></svg>';
        }
        return '<svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3v4M13 3v4M6 7h10v4a5 5 0 0 1-10 0V7zM11 16v3"/></svg>';
      }

      function applyTheme(t) {
        state.theme = t === "light" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", state.theme);
        try { localStorage.setItem("sottle_registry_theme", state.theme); } catch {}
        document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
          btn.classList.toggle("active", btn.dataset.themeBtn === state.theme);
        });
      }

      function renderCategoryPills() {
        const cats = Array.from(new Set((REGISTRY.plugins || []).map((p) => p.category).filter(Boolean))).sort();
        const container = $("category-pills");
        if (cats.length <= 1) {
          container.style.display = "none";
          return;
        }
        const allCats = ["all", ...cats];
        container.innerHTML = allCats.map((cat) => {
          const label = cat === "all" ? "All Categories" : cat.charAt(0).toUpperCase() + cat.slice(1);
          return '<button type="button" class="cat-pill ' + (state.category === cat ? "active" : "") + '" data-cat="' + esc(cat) + '">' + esc(label) + "</button>";
        }).join("");
      }

      function renderGrid() {
        const plugins = REGISTRY.plugins || [];
        const q = state.query.trim().toLowerCase();

        const filtered = plugins.filter((p) => {
          if (state.tier === "official" && !p.official) return false;
          if (state.tier === "community" && p.official) return false;
          if (state.category !== "all" && (p.category || "general") !== state.category) return false;
          if (q) {
            const hosts = (p.permissions && p.permissions.network ? p.permissions.network : []).join(" ");
            const hay = [p.name, p.id, p.sourceType, p.description, p.author, p.category || "", hosts].join(" ").toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        $("results-count").textContent = "Showing " + filtered.length + " of " + plugins.length + " plugin" + (plugins.length === 1 ? "" : "s");
        const grid = $("plugin-grid");

        if (!filtered.length) {
          grid.innerHTML = \`
            <div class="empty-state">
              <div style="font-weight:600;color:var(--text-primary)">No matching plugins</div>
              <p>Try clearing your search or switching the provenance filter.</p>
              <button type="button" class="btn sm" id="btn-reset-filters" style="margin-top:12px">Reset Filters</button>
            </div>\`;
          const resetBtn = $("btn-reset-filters");
          if (resetBtn) {
            resetBtn.addEventListener("click", () => {
              state.query = "";
              state.tier = "all";
              state.category = "all";
              $("search-input").value = "";
              document.querySelectorAll("[data-tier]").forEach((b) => b.classList.toggle("active", b.dataset.tier === "all"));
              renderCategoryPills();
              renderGrid();
            });
          }
          return;
        }

        grid.innerHTML = filtered.map((p) => {
          const hosts = (p.permissions && Array.isArray(p.permissions.network)) ? p.permissions.network : [];
          const fsPaths = (p.permissions && Array.isArray(p.permissions.filesystem)) ? p.permissions.filesystem : [];
          const sizeStr = formatBytes(p.byteSize);
          const shortSha = String(p.sha256 || "").slice(0, 12);

          return \`
            <article class="plugin-card">
              <div class="card-head">
                <span class="card-icon \${p.official ? "is-official" : ""}" aria-hidden="true">\${pluginIconSVG(p)}</span>
                <div class="card-title-block">
                  <div class="card-title-row">
                    <h2 class="card-name">\${esc(p.name)}</h2>
                    <span class="ver-chip">v\${esc(p.version)}</span>
                    <span class="tier-badge \${p.official ? "official" : ""}">\${p.official ? "Official" : "Community"}</span>
                  </div>
                  <div class="card-id-row">
                    <span>\${esc(p.id)}</span>
                    <span>·</span>
                    <span>by \${esc(p.author)}</span>
                    <button type="button" class="copy-mini" data-copy="\${esc(p.id)}" data-label="Copied plugin ID">Copy ID</button>
                  </div>
                </div>
              </div>

              <p class="card-desc">\${esc(p.description)}</p>

              <div class="card-perms">
                \${hosts.length
                  ? hosts.map((h) => '<span class="chip">net: ' + esc(h) + "</span>").join("")
                  : '<span class="chip">0 network hosts</span>'}
                \${fsPaths.length ? '<span class="chip">fs: ' + esc(fsPaths.join(", ")) + "</span>" : ""}
                \${p.kind === "capture"
                  ? '<span class="chip">Capture Recipe · 0 JS</span>'
                  : p.kind === "view"
                    ? '<span class="chip">Browser View</span>'
                    : '<span class="chip">Node &ge; ' + esc(p.minNodeVersion || "20") + "</span>"}
                \${sizeStr ? '<span class="chip">' + esc(sizeStr) + "</span>" : ""}
              </div>

              <div class="card-foot">
                <button type="button" class="sha-btn" data-copy="\${esc(p.sha256)}" data-label="Copied full SHA-256" title="Click to copy full SHA-256 checksum">
                  <span>sha256: \${esc(shortSha)}…</span>
                </button>
                <div class="card-actions">
                  \${p.homepage ? '<a class="btn sm" href="' + esc(p.homepage) + '" target="_blank" rel="noopener">Source ↗</a>' : ""}
                  <a class="btn sm prominent" href="sottle://plugins/install?id=\${encodeURIComponent(p.id)}" data-install-name="\${esc(p.name)}" data-download-url="\${esc(p.downloadUrl)}">Install</a>
                </div>
              </div>
            </article>
          \`;
        }).join("");
      }

      // Wire events
      document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
        btn.addEventListener("click", () => applyTheme(btn.dataset.themeBtn));
      });

      $("search-input").addEventListener("input", (e) => {
        state.query = e.target.value;
        renderGrid();
      });

      document.querySelectorAll("[data-tier]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.tier = btn.dataset.tier;
          document.querySelectorAll("[data-tier]").forEach((b) => b.classList.toggle("active", b === btn));
          renderGrid();
        });
      });

      document.addEventListener("click", (e) => {
        const catBtn = e.target.closest("[data-cat]");
        if (catBtn) {
          state.category = catBtn.dataset.cat;
          renderCategoryPills();
          renderGrid();
          return;
        }
        const copyBtn = e.target.closest("[data-copy]");
        if (copyBtn) {
          copyText(copyBtn.dataset.copy, copyBtn.dataset.label || "Copied");
          return;
        }
        const installBtn = e.target.closest("[data-install-name]");
        if (installBtn) {
          const name = installBtn.dataset.installName || "plugin";
          const dl = installBtn.dataset.downloadUrl || "";
          toast(
            "",
            '<span>Opening Sottle to install <strong>' + esc(name) + '</strong>…</span>' +
            '<span class="toast-sep">·</span>' +
            '<a href="https://sottle.app/#download" target="_blank" rel="noopener">Get Sottle ↗</a>' +
            (dl ? '<span class="toast-sep">·</span><a href="' + esc(dl) + '">.tar.gz</a>' : ""),
            6500
          );
        }
      });

      window.addEventListener("keydown", (e) => {
        if (e.key === "/" && document.activeElement !== $("search-input") && !e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          $("search-input").focus();
        } else if (e.key === "Escape" && document.activeElement === $("search-input")) {
          $("search-input").blur();
        }
      });

      applyTheme(state.theme);
      renderCategoryPills();
      renderGrid();
    })();
  </script>
</body>
</html>
`;
}
