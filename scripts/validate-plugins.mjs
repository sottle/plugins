#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OFFICIAL_DIR = path.join(ROOT, "official");
const COMMUNITY_DIR = path.join(ROOT, "registry", "plugins");

const RESERVED_SOURCE_TYPES = new Set(["github", "obsidian", "bookmark", "x", "rss", "arxiv", "session"]);
const ID_RE = /^[a-z0-9][a-z0-9._-]{2,63}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SHA256_RE = /^[0-9a-f]{64}$/i;

const errors = [];
const seenIds = new Set();
const seenSourceTypes = new Set();

function assert(cond, msg) {
  if (!cond) errors.push(msg);
}

function validateManifestCommon(m, label) {
  assert(m && typeof m === "object", `${label}: must be a JSON object`);
  assert(m.schemaVersion === 1, `${label}: schemaVersion must be 1`);
  assert(typeof m.id === "string" && ID_RE.test(m.id), `${label}: invalid id "${m.id}"`);
  assert(typeof m.sourceType === "string" && m.sourceType.trim().length > 0, `${label}: missing sourceType`);
  const isOfficialXCapture =
    m.kind === "capture" &&
    typeof m.id === "string" &&
    m.id.startsWith("sottle.") &&
    typeof m.sourceType === "string" &&
    m.sourceType.toLowerCase() === "x";
  if (typeof m.sourceType === "string" && !isOfficialXCapture) {
    assert(!RESERVED_SOURCE_TYPES.has(m.sourceType.toLowerCase()), `${label}: sourceType "${m.sourceType}" is reserved for built-in sources`);
  }
  assert(typeof m.name === "string" && m.name.trim().length > 0, `${label}: missing name`);
  assert(typeof m.shortBadge === "string" && m.shortBadge.trim().length >= 1 && m.shortBadge.trim().length <= 4, `${label}: shortBadge must be 1–4 chars`);
  assert(typeof m.version === "string" && SEMVER_RE.test(m.version), `${label}: invalid semver version "${m.version}"`);
  assert(typeof m.description === "string" && m.description.trim().length >= 10, `${label}: description must be at least 10 chars`);
  assert(typeof m.author === "string" && m.author.trim().length > 0, `${label}: missing author`);

  if (typeof m.id === "string") {
    assert(!seenIds.has(m.id), `${label}: duplicate plugin id "${m.id}"`);
    seenIds.add(m.id);
  }
  if (typeof m.sourceType === "string") {
    const st = m.sourceType.toLowerCase();
    assert(!seenSourceTypes.has(st), `${label}: duplicate sourceType "${st}"`);
    seenSourceTypes.add(st);
  }
}

// 1. Validate official plugins
if (fs.existsSync(OFFICIAL_DIR)) {
  for (const dirent of fs.readdirSync(OFFICIAL_DIR, { withFileTypes: true })) {
    if (!dirent.isDirectory()) continue;
    const dir = path.join(OFFICIAL_DIR, dirent.name);
    const manifestPath = path.join(dir, "manifest.json");
    if (!fs.existsSync(manifestPath)) {
      errors.push(`official/${dirent.name}: missing manifest.json`);
      continue;
    }
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    validateManifestCommon(manifest, `official/${dirent.name}/manifest.json`);
    if (typeof manifest.id === "string") {
      assert(manifest.id.startsWith("sottle."), `official/${dirent.name}: official plugin id "${manifest.id}" must start with "sottle."`);
    }

    const isView = manifest?.kind === "view";
    const isCapture = manifest?.kind === "capture";
    const entry = isView ? manifest?.view?.entry : isCapture ? manifest?.capture?.entry : manifest?.runtime?.entry;
    const entryField = isView ? "view.entry" : isCapture ? "capture.entry" : "runtime.entry";
    assert(typeof entry === "string" && entry.length > 0, `official/${dirent.name}: missing ${entryField}`);
    if (typeof entry === "string") {
      const entryPath = path.resolve(dir, entry);
      assert(entryPath.startsWith(dir + path.sep), `official/${dirent.name}: ${entryField} escapes plugin folder`);
      assert(fs.existsSync(entryPath), `official/${dirent.name}: entry "${entry}" not found (run build first)`);
    }
  }
}

// 2. Validate community plugin descriptors in registry/plugins/*.json
if (fs.existsSync(COMMUNITY_DIR)) {
  for (const file of fs.readdirSync(COMMUNITY_DIR)) {
    if (!file.endsWith(".json")) continue;
    const filePath = path.join(COMMUNITY_DIR, file);
    const entry = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const label = `registry/plugins/${file}`;
    validateManifestCommon(entry, label);
    if (typeof entry.id === "string") {
      assert(!entry.id.toLowerCase().startsWith("sottle."), `${label}: community plugin id "${entry.id}" cannot use the reserved "sottle." namespace`);
      assert(file === `${entry.id}.json`, `${label}: filename must match plugin id ("${entry.id}.json")`);
    }
    if (typeof entry.author === "string") {
      assert(entry.author.trim().toLowerCase() !== "sottle", `${label}: community plugin author cannot be "Sottle"`);
    }
    assert(typeof entry.downloadUrl === "string" && entry.downloadUrl.startsWith("https://"), `${label}: downloadUrl must be an https:// URL`);
    assert(typeof entry.sha256 === "string" && SHA256_RE.test(entry.sha256), `${label}: sha256 must be a 64-character hex digest`);
    if (entry.homepage) {
      assert(typeof entry.homepage === "string" && entry.homepage.startsWith("https://"), `${label}: homepage must start with https://`);
    }
  }
}

if (errors.length > 0) {
  console.error("Plugin validation failed:");
  for (const err of errors) console.error("  -", err);
  process.exit(1);
}

console.log(`Validated ${seenIds.size} plugin(s) cleanly: ${Array.from(seenIds).join(", ")}`);
