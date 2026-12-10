#!/usr/bin/env node
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OFFICIAL_DIR = path.join(ROOT, "official");
const COMMUNITY_DIR = path.join(ROOT, "registry", "plugins");
const DIST_DIR = path.join(ROOT, "dist");
const ARCHIVES_DIR = path.join(DIST_DIR, "archives");
const BASE_URL = (process.env.SOTTLE_REGISTRY_BASE_URL || "https://sottle.github.io/plugins").replace(/\/+$/, "");

// Always run schema & integrity validation first
execFileSync(process.execPath, [path.join(import.meta.dirname, "validate-plugins.mjs")], {
  stdio: "inherit"
});

fs.rmSync(DIST_DIR, { recursive: true, force: true });
fs.mkdirSync(ARCHIVES_DIR, { recursive: true });

const plugins = [];

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function inferCategory(sourceType) {
  if (["notion", "feishu", "obsidian", "flomo"].includes(sourceType)) return "notes";
  if (["raindrop", "instapaper", "readwise", "arena"].includes(sourceType)) return "bookmarks";
  if (["zotero", "arxiv"].includes(sourceType)) return "research";
  if (["eagle", "mobbin"].includes(sourceType)) return "design";
  return "general";
}

// 1. Package official plugins into clean deterministic tarballs
if (fs.existsSync(OFFICIAL_DIR)) {
  const dirs = fs
    .readdirSync(OFFICIAL_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const name of dirs) {
    const pluginDir = path.join(OFFICIAL_DIR, name);
    const manifestPath = path.join(pluginDir, "manifest.json");
    if (!fs.existsSync(manifestPath)) continue;

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const archiveName = `${manifest.id}-${manifest.version}.tar.gz`;
    const archivePath = path.join(ARCHIVES_DIR, archiveName);

    // Stage only runtime files (manifest.json + built entry + optional icon file)
    const stageDir = fs.mkdtempSync(path.join(DIST_DIR, ".stage-"));
    try {
      fs.copyFileSync(manifestPath, path.join(stageDir, "manifest.json"));

      const entryRel = manifest.runtime.entry;
      const entrySrc = path.join(pluginDir, entryRel);
      const entryDst = path.join(stageDir, entryRel);
      fs.mkdirSync(path.dirname(entryDst), { recursive: true });
      fs.copyFileSync(entrySrc, entryDst);

      if (manifest.icon?.file) {
        const iconSrc = path.join(pluginDir, manifest.icon.file);
        if (fs.existsSync(iconSrc)) {
          const iconDst = path.join(stageDir, manifest.icon.file);
          fs.mkdirSync(path.dirname(iconDst), { recursive: true });
          fs.copyFileSync(iconSrc, iconDst);
        }
      }

      execFileSync("tar", ["-czf", archivePath, "-C", stageDir, "."], { stdio: "inherit" });
    } finally {
      fs.rmSync(stageDir, { recursive: true, force: true });
    }

    const sha256 = sha256File(archivePath);
    const byteSize = fs.statSync(archivePath).size;

    plugins.push({
      id: manifest.id,
      sourceType: manifest.sourceType,
      name: manifest.name,
      shortBadge: manifest.shortBadge,
      version: manifest.version,
      description: manifest.description,
      author: manifest.author,
      homepage: manifest.homepage || "https://github.com/sottle/plugins",
      official: true,
      category: inferCategory(manifest.sourceType),
      icon: manifest.icon || { sfSymbol: "puzzlepiece.extension" },
      permissions: manifest.permissions || { filesystem: [], network: [] },
      minNodeVersion: manifest.runtime?.minNodeVersion || "20",
      downloadUrl: `${BASE_URL}/archives/${archiveName}`,
      sha256,
      byteSize
    });
  }
}

// 2. Include validated community plugin descriptors
if (fs.existsSync(COMMUNITY_DIR)) {
  const files = fs.readdirSync(COMMUNITY_DIR).filter((f) => f.endsWith(".json")).sort();
  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(COMMUNITY_DIR, file), "utf8"));
    plugins.push({
      id: raw.id,
      sourceType: raw.sourceType,
      name: raw.name,
      shortBadge: raw.shortBadge,
      version: raw.version,
      description: raw.description,
      author: raw.author,
      homepage: raw.homepage || "https://github.com/sottle/plugins",
      official: false,
      category: raw.category || inferCategory(raw.sourceType),
      icon: raw.icon || { sfSymbol: "puzzlepiece.extension" },
      permissions: raw.permissions || { filesystem: [], network: [] },
      minNodeVersion: raw.minNodeVersion || "20",
      downloadUrl: raw.downloadUrl,
      sha256: raw.sha256.toLowerCase(),
      byteSize: Number(raw.byteSize || 0)
    });
  }
}

const registry = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  baseUrl: BASE_URL,
  plugins
};

fs.writeFileSync(path.join(DIST_DIR, "registry.json"), JSON.stringify(registry, null, 2) + "\n");

// Clean static index page for GitHub Pages root
const rows = plugins
  .map(
    (p) =>
      `<li><strong>${p.name}</strong> (<code>${p.id}</code> · v${p.version}) — ${p.description}</li>`
  )
  .join("\n      ");

fs.writeFileSync(
  path.join(DIST_DIR, "index.html"),
  `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Sottle Plugin Registry</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #0d0e11; color: #eceef2; max-width: 720px; margin: 48px auto; padding: 0 20px; line-height: 1.6; }
    code { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 0.9em; background: rgba(255,255,255,0.06); padding: 2px 6px; border-radius: 4px; }
    a { color: #32d74b; }
    li { margin-bottom: 10px; }
  </style>
</head>
<body>
  <h1>Sottle Plugin Registry</h1>
  <p>Machine-readable index: <a href="./registry.json"><code>registry.json</code></a> (${plugins.length} plugins)</p>
  <ul>
      ${rows}
  </ul>
</body>
</html>
`
);

console.log(`Built dist/registry.json with ${plugins.length} plugin(s):`);
for (const p of plugins) {
  console.log(`  - ${p.id}@${p.version} (${p.byteSize} bytes, sha256=${p.sha256.slice(0, 12)}…)`);
}
