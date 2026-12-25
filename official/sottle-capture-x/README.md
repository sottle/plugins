# sottle-capture-x

Official declarative capture plugin (`kind: "capture"`) for **Sottle** that syncs **X (Twitter)** Bookmarks, Likes, quoted posts, and full X Articles into your local Sottle knowledge base.

## Key Properties

- **100% Declarative JSON (`recipe.json`)**: Zero remote JS execution; DOM selector updates ship directly via Sottle's Plugin Marketplace without waiting for a Chrome extension release.
- **Zero Always-On Page Listeners**: Runs only on-demand inside a managed sync window when triggered manually or via your chosen schedule in **Sottle Capture Dashboard → Site Plugins**.
- **Full XDS & Legacy Coverage**: Supports X's XDS `/i/history` & `/i/history/likes` migration alongside legacy timeline DOM, Twitter Snowflake timestamp decoding, nested quote separation, and X Article Markdown hydration.
