#!/usr/bin/env node
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { renderRegistryPageHTML } from "./render-registry-page.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const OFFICIAL_DIR = path.join(ROOT, "official");
const COMMUNITY_DIR = path.join(ROOT, "registry", "plugins");
const DIST_DIR = path.join(ROOT, "dist");
const ARCHIVES_DIR = path.join(DIST_DIR, "archives");
const BASE_URL = (process.env.SOTTLE_REGISTRY_BASE_URL || "https://sottle.app/plugins").replace(/\/+$/, "");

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

function inferCategory(sourceType, kind) {
  if (kind === "view") return "views";
  if (kind === "capture") return "capture";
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
    const tempArchivePath = path.join(ARCHIVES_DIR, `${manifest.id}-${manifest.version}.tmp.tar.gz`);

    // Stage only runtime files (manifest.json + built entry + optional icon file)
    const stageDir = fs.mkdtempSync(path.join(DIST_DIR, ".stage-"));
    try {
      fs.copyFileSync(manifestPath, path.join(stageDir, "manifest.json"));

      const isView = manifest.kind === "view";
      const isCapture = manifest.kind === "capture";
      const entryRel = isView ? manifest.view.entry : isCapture ? manifest.capture.entry : manifest.runtime.entry;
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

      // Clamp file mtimes & strip gzip header timestamps (`gzip -n`) so identical plugin
      // contents always produce bit-for-bit identical tarballs and SHA-256 digests.
      const fixedTime = new Date("2025-01-01T00:00:00Z");
      function normalizeTimes(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) normalizeTimes(full);
          fs.utimesSync(full, fixedTime, fixedTime);
        }
        fs.utimesSync(dir, fixedTime, fixedTime);
      }
      normalizeTimes(stageDir);

      const stagedFiles = [];
      function walkRel(dir, prefix = "") {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
          const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walkRel(full, rel);
          else stagedFiles.push(rel);
        }
      }
      walkRel(stageDir);

      const tarBuf = execFileSync("tar", ["-cf", "-", "-C", stageDir, ...stagedFiles], {
        env: { ...process.env, COPYFILE_DISABLE: "1" }
      });
      const gzBuf = execFileSync("gzip", ["-n", "-9"], { input: tarBuf });
      fs.writeFileSync(tempArchivePath, gzBuf);
    } finally {
      fs.rmSync(stageDir, { recursive: true, force: true });
    }

    // Content-addressed archive filename prevents CDN/proxy cache skew against SHA-256 verification.
    const sha256 = sha256File(tempArchivePath);
    const archiveName = `${manifest.id}-${manifest.version}-${sha256.slice(0, 12)}.tar.gz`;
    const archivePath = path.join(ARCHIVES_DIR, archiveName);
    fs.renameSync(tempArchivePath, archivePath);
    const byteSize = fs.statSync(archivePath).size;

    plugins.push({
      id: manifest.id,
      kind: manifest.kind || "source",
      sourceType: manifest.sourceType,
      name: manifest.name,
      shortBadge: manifest.shortBadge,
      version: manifest.version,
      description: manifest.description,
      author: manifest.author,
      homepage: manifest.homepage || "https://github.com/sottle/plugins",
      official: true,
      category: inferCategory(manifest.sourceType, manifest.kind),
      icon: manifest.icon || { sfSymbol: "puzzlepiece.extension" },
      permissions: manifest.permissions || { filesystem: [], network: [] },
      minNodeVersion: manifest.runtime?.minNodeVersion || (manifest.kind === "view" || manifest.kind === "capture" ? null : "20"),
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
      kind: raw.kind || "source",
      sourceType: raw.sourceType,
      name: raw.name,
      shortBadge: raw.shortBadge,
      version: raw.version,
      description: raw.description,
      author: raw.author,
      homepage: raw.homepage || "https://github.com/sottle/plugins",
      official: false,
      category: raw.category || inferCategory(raw.sourceType, raw.kind),
      icon: raw.icon || { sfSymbol: "puzzlepiece.extension" },
      permissions: raw.permissions || { filesystem: [], network: [] },
      minNodeVersion: raw.minNodeVersion !== undefined ? raw.minNodeVersion : (raw.kind === "view" || raw.kind === "capture" ? null : "20"),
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
fs.writeFileSync(path.join(DIST_DIR, "index.html"), renderRegistryPageHTML(registry));

console.log(`Built dist/registry.json with ${plugins.length} plugin(s):`);
for (const p of plugins) {
  console.log(`  - ${p.id}@${p.version} (${p.byteSize} bytes, sha256=${p.sha256.slice(0, 12)}…)`);
}
