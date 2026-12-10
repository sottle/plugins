# Sottle Plugins (`sottle/plugins`)

Official reference source plugins and the static, SHA-256-verified community plugin registry for **Sottle**.

- **Plugin Registry Showcase**: `https://sottle.mageek.build/plugins/`
- **Live Registry JSON**: `https://sottle.mageek.build/plugins/registry.json`
- **Plugin Developer Guide**: [`sottle/plugin-sdk/docs/plugin-developer-guide.md`](https://github.com/sottle/plugin-sdk/blob/main/docs/plugin-developer-guide.md)

## Structure & Trust Boundaries

- `official/` — Official open-source plugins maintained by Sottle (`id` must start with `sottle.`, automatically packaged into `dist/archives/` and marked `"official": true`):
  - `sottle-source-notion` (`sottle.notion`) — Incremental Notion API sync + GFM Markdown converter
  - `sottle-source-feishu` (`sottle.feishu`) — Feishu / Lark Wiki & Docx sync + GFM Markdown converter
- `registry/plugins/` — One JSON descriptor per community plugin (`<plugin-id>.json`), validated by CI and aggregated into `dist/registry.json` with `"official": false`.
  - Community plugins **cannot** use the reserved `sottle.*` namespace, `"author": "Sottle"`, or built-in `sourceType` names (`github`, `obsidian`, `x`, `rss`, `arxiv`, `session`).

## Validation & Local Registry Build

```bash
# Run official plugin unit tests
bun test official/sottle-source-notion official/sottle-source-feishu

# Validate all official & community manifests and generate dist/registry.json + tarballs
node scripts/validate-plugins.mjs
node scripts/build-registry.mjs
```

Merging to `main` automatically runs `.github/workflows/publish-registry.yml` and publishes `dist/registry.json` and official archives to GitHub Pages.
