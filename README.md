# Sottle Plugins (`sottle/plugins`)

Official reference plugins and the static, SHA-256-verified community plugin registry for **Sottle** — supporting **Source (`source`)**, **Declarative Capture (`capture`)**, and **Browser View (`view`)** plugins.

- **Plugin Registry Showcase**: `https://sottle.app/plugins/`
- **Live Registry JSON**: `https://sottle.app/plugins/registry.json`
- **Plugin Developer Guide**: [`sottle/plugin-sdk/docs/plugin-developer-guide.md`](https://github.com/sottle/plugin-sdk/blob/main/docs/plugin-developer-guide.md) (rendered at [`https://sottle.app/docs?doc=plugin-sdk`](https://sottle.app/docs?doc=plugin-sdk))

## Structure & Trust Boundaries

- `official/` — Official open-source plugins maintained by Sottle (`id` must start with `sottle.`, automatically packaged into `dist/archives/` and marked `"official": true`):
  - `sottle-source-notion` (`sottle.notion`, `kind: "source"`) — Incremental Notion API sync + GFM Markdown converter
  - `sottle-source-feishu` (`sottle.feishu`, `kind: "source"`) — Feishu / Lark Wiki & Docx sync + GFM Markdown converter
  - `sottle-capture-x` (`sottle.x`, `kind: "capture"`) — Declarative JSON capture recipe for X (Twitter) Bookmarks, Likes, quotes, and full X Articles
  - `sottle-view-wrapped` (`sottle.wrapped`, `kind: "view"`) — Annual local knowledge Wrapped dashboard served locally in the browser
- `registry/plugins/` — One JSON descriptor per community plugin (`<plugin-id>.json`), validated by CI and aggregated into `dist/registry.json` with `"official": false` (e.g., `tthallos.flomo`, `tthallos.instapaper`, `tthallos.rednote`).
  - Community plugins **cannot** use the reserved `sottle.*` namespace, `"author": "Sottle"`, or reserved built-in `sourceType` names (`github`, `obsidian`, `bookmark`, `x`, `rss`, `arxiv`, `session`).

## Validation & Local Registry Build

```bash
# Run official source plugin unit tests
bun test official/sottle-source-notion official/sottle-source-feishu

# Validate all official & community manifests and generate dist/registry.json + tarballs
node scripts/validate-plugins.mjs
node scripts/build-registry.mjs
```

Merging to `main` automatically runs `.github/workflows/publish-registry.yml` and publishes `dist/registry.json`, `dist/index.html`, and official archives to GitHub Pages.
