import type {
  NormalizedItem,
  PluginFailFn,
  PluginMetadataField,
  SottleSourcePlugin,
} from "@sottle/plugin-sdk";
import {
  blocksToMarkdown,
  extractFirstSummary,
  extractPageCover,
  extractPageReferenceUrl,
  extractPageTags,
  extractPageTitle,
  type NotionBlock,
  type NotionPage,
} from "./markdown.ts";

interface NotionConfig {
  parentIds?: string;
  maxPages?: string;
}

interface NotionSecrets {
  notionToken?: string;
}

const NOTION_API = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

function normalizeNotionId(raw: string): string {
  return raw.replace(/-/g, "").trim().toLowerCase();
}

function parseParentFilter(raw?: string): Set<string> {
  if (!raw) return new Set();
  const ids = raw
    .split(",")
    .map((s) => {
      const m = s.match(/([0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/);
      return normalizeNotionId(m ? m[1] : s);
    })
    .filter((s) => s.length >= 16);
  return new Set(ids);
}

async function notionRequest<T>(
  path: string,
  token: string,
  fail: PluginFailFn,
  signal: AbortSignal,
  options?: { method?: string; body?: unknown }
): Promise<T> {
  const maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const res = await fetch(`${NOTION_API}${path}`, {
      method: options?.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal,
    });

    if (res.status === 429 && attempt < maxAttempts - 1) {
      const retryAfter = Number(res.headers.get("retry-after") || "1");
      const delayMs = Math.min(8000, Math.max(500, retryAfter * 1000));
      await new Promise((r) => setTimeout(r, delayMs));
      continue;
    }

    if (res.status === 401) {
      fail("auth_invalid", "Notion token is invalid or revoked. Check your Internal Integration Secret.");
    }
    if (res.status === 403) {
      fail("auth_invalid", "Notion integration lacks access. Share pages via ••• → Connections in Notion.");
    }
    if (res.status === 429) {
      fail("rate_limit", "Notion API rate limit reached. Try syncing again in a moment.", { retryable: true });
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      fail("network", `Notion API HTTP ${res.status}: ${text.slice(0, 180)}`, { retryable: res.status >= 500 });
    }
    return (await res.json()) as T;
  }
  fail("rate_limit", "Notion API rate limit exceeded after retries.", { retryable: true });
}

async function fetchBlockTree(
  blockId: string,
  token: string,
  fail: PluginFailFn,
  signal: AbortSignal,
  depth = 0
): Promise<NotionBlock[]> {
  if (depth > 3 || signal.aborted) return [];
  const results: NotionBlock[] = [];
  let cursor: string | undefined;

  for (let pageIdx = 0; pageIdx < 12; pageIdx++) {
    if (signal.aborted) break;
    const qs = cursor ? `?page_size=100&start_cursor=${encodeURIComponent(cursor)}` : "?page_size=100";
    const resp = await notionRequest<{
      results?: NotionBlock[];
      has_more?: boolean;
      next_cursor?: string | null;
    }>(`/blocks/${blockId}/children${qs}`, token, fail, signal);

    const blocks = resp.results ?? [];
    for (const block of blocks) {
      if (
        block.has_children &&
        depth < 3 &&
        block.type !== "child_page" &&
        block.type !== "child_database"
      ) {
        block.children = await fetchBlockTree(block.id, token, fail, signal, depth + 1);
      }
      results.push(block);
    }

    if (!resp.has_more || !resp.next_cursor) break;
    cursor = resp.next_cursor;
  }

  return results;
}

function matchesParentFilter(page: NotionPage, filter: Set<string>): boolean {
  if (filter.size === 0) return true;
  const parent = page.parent;
  if (!parent) return false;
  const candidates = [parent.database_id, parent.data_source_id, parent.page_id]
    .filter((id): id is string => Boolean(id))
    .map(normalizeNotionId);
  return candidates.some((id) => filter.has(id));
}

const plugin: SottleSourcePlugin<NotionConfig, NotionSecrets> = {
  async validate({ secrets, signal, fail }) {
    const token = (secrets.notionToken || "").trim();
    if (!token) {
      fail("config_invalid", "Enter your Notion Internal Integration Token first.");
    }

    const me = await notionRequest<{ name?: string; bot?: { workspace_name?: string } }>(
      "/users/me",
      token,
      fail,
      signal
    );

    const searchSample = await notionRequest<{ results?: NotionPage[] }>(
      "/search",
      token,
      fail,
      signal,
      {
        method: "POST",
        body: {
          filter: { property: "object", value: "page" },
          page_size: 5,
        },
      }
    );

    const wsName = me.bot?.workspace_name || me.name || "Notion";
    const sampleCount = searchSample.results?.length ?? 0;
    if (sampleCount === 0) {
      return {
        summary: `Connected to ${wsName} · 0 shared pages yet (share pages via ••• → Connections)`,
      };
    }
    return {
      summary: `Connected to ${wsName} · ${sampleCount >= 5 ? "5+" : sampleCount} shared pages ready`,
    };
  },

  async sync({ config, secrets, cursor, mode, signal, emit, progress, log, fail }) {
    const token = (secrets.notionToken || "").trim();
    if (!token) {
      fail("config_invalid", "Enter your Notion Internal Integration Token first.");
    }

    const since = mode === "full" ? null : cursor;
    const parentFilter = parseParentFilter(config.parentIds);
    const maxPages = Math.min(1000, Math.max(10, Number(config.maxPages) || 150));

    progress({ completed: 0, message: "Searching shared Notion pages…" });

    const candidates: NotionPage[] = [];
    let startCursor: string | undefined;
    let newestEdited = since ?? "";

    while (candidates.length < maxPages && !signal.aborted) {
      const body: Record<string, unknown> = {
        filter: { property: "object", value: "page" },
        sort: { direction: "descending", timestamp: "last_edited_time" },
        page_size: 50,
      };
      if (startCursor) body.start_cursor = startCursor;

      const resp = await notionRequest<{
        results?: NotionPage[];
        has_more?: boolean;
        next_cursor?: string | null;
      }>("/search", token, fail, signal, { method: "POST", body });

      const pages = resp.results ?? [];
      if (pages.length === 0) break;

      let reachedCursor = false;
      for (const page of pages) {
        if (page.archived || page.in_trash) continue;
        const edited = page.last_edited_time || page.created_time || "";
        if (since && edited && edited <= since) {
          reachedCursor = true;
          break;
        }
        if (edited > newestEdited) newestEdited = edited;
        if (!matchesParentFilter(page, parentFilter)) continue;
        candidates.push(page);
        if (candidates.length >= maxPages) break;
      }

      if (reachedCursor || !resp.has_more || !resp.next_cursor) break;
      startCursor = resp.next_cursor;
    }

    log(`Found ${candidates.length} updated Notion page(s)`);
    if (candidates.length === 0) {
      progress({ completed: 0, total: 0, message: "Notion is up to date" });
      return { cursor: newestEdited || cursor || new Date().toISOString() };
    }

    let processed = 0;
    let batch: NormalizedItem[] = [];

    for (const page of candidates) {
      if (signal.aborted) break;
      const title = extractPageTitle(page);
      const tags = extractPageTags(page);
      const cover = extractPageCover(page);
      const refUrl = extractPageReferenceUrl(page);
      const pageUrl = page.url || `https://www.notion.so/${normalizeNotionId(page.id)}`;

      let markdown = "";
      try {
        const blocks = await fetchBlockTree(page.id, token, fail, signal, 0);
        markdown = blocksToMarkdown(blocks);
      } catch (err) {
        log(`Block fetch skipped for ${page.id}: ${err instanceof Error ? err.message : String(err)}`);
      }

      const description = extractFirstSummary(markdown);
      const fields: PluginMetadataField[] = [{ label: "Type", value: page.parent?.database_id ? "Database Page" : "Page" }];
      if (refUrl) {
        fields.push({ label: "Reference", value: refUrl, url: refUrl });
      }

      const iconPrefix = page.icon?.emoji ? `${page.icon.emoji} ` : "";
      batch.push({
        sourceId: page.id,
        identifier: title,
        url: pageUrl,
        title: `${iconPrefix}${title}`.trim(),
        description,
        primaryLanguage: "Notion",
        savedAt: page.last_edited_time || page.created_time || new Date().toISOString(),
        rawContent: markdown || `# ${title}`,
        contentFormat: "markdown",
        coverImageUrl: cover,
        tags,
        fields,
        actions: [
          { label: "Open in Notion ↗", kind: "openURL", target: pageUrl },
        ],
      });

      processed += 1;
      if (batch.length >= 10 || processed === candidates.length) {
        emit(batch);
        batch = [];
      }

      progress({
        completed: processed,
        total: candidates.length,
        message: `Synced ${processed}/${candidates.length} Notion pages…`,
      });
    }

    return { cursor: newestEdited || cursor || new Date().toISOString() };
  },
};

export default plugin;
