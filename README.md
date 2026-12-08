# Sottle Plugins (`sottle/plugins`)

Official reference source plugins and the static community plugin registry for **Sottle**.

## Structure

- `official/` — Official open-source reference plugins maintained by Sottle:
  - `sottle-source-notion` (`sottle.notion`) — Incremental Notion API sync + GFM Markdown converter
  - `sottle-source-feishu` (`sottle.feishu`) — Feishu / Lark Wiki & Docx sync + GFM Markdown converter
- `registry/plugins/` — One JSON manifest per community plugin (`<plugin-id>.json`), validated by CI and aggregated into `dist/registry.json`

## Development & Testing

```bash
bun test official/sottle-source-notion official/sottle-source-feishu
```

See the [Sottle Source Plugin Developer Guide](https://github.com/sottle/plugin-sdk/blob/main/docs/plugin-developer-guide.md) to build and submit your own plugin.
