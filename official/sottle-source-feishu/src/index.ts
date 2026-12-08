import type {
  NormalizedItem,
  PluginFailFn,
  SottleSourcePlugin,
} from "@sottle/plugin-sdk";
import {
  extractFeishuSummary,
  feishuBlocksToMarkdown,
  parseFeishuDocumentRefs,
  type FeishuBlock,
} from "./markdown.ts";

interface FeishuConfig {
  region?: string;
  appId?: string;
  spaceIds?: string;
  documentUrls?: string;
  maxDocs?: string;
}

interface FeishuSecrets {
  appSecret?: string;
}

interface WikiSpace {
  space_id: string;
  name?: string;
}

interface WikiNode {
  space_id?: string;
  node_token: string;
  obj_token: string;
  obj_type: string;
  title?: string;
  has_child?: boolean;
  obj_create_time?: string;
  obj_edit_time?: string;
}

interface DiscoveredDoc {
  docId: string;
  title: string;
  url: string;
  spaceName?: string;
  nodeToken?: string;
  editStamp: string;
  savedAtIso: string;
}

function apiBase(region?: string): { api: string; webHost: string; label: string } {
  if ((region || "").toLowerCase() === "lark") {
    return {
      api: "https://open.larksuite.com/open-apis",
      webHost: "https://larksuite.com",
      label: "Lark",
    };
  }
  return {
    api: "https://open.feishu.cn/open-apis",
    webHost: "https://feishu.cn",
    label: "Feishu",
  };
}

function parseEpochToIso(raw?: string | number): string {
  if (!raw) return new Date().toISOString();
  const n = Number(raw);
  if (!Number.isNaN(n) && n > 1_000_000_000) {
    const ms = n > 1_000_000_000_000 ? n : n * 1000;
    return new Date(ms).toISOString();
  }
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

async function fetchTenantToken(
  base: string,
  appId: string,
  appSecret: string,
  fail: PluginFailFn,
  signal: AbortSignal
): Promise<string> {
  const res = await fetch(`${base}/auth/v3/tenant_access_token/internal`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
    signal,
  });
  const data = (await res.json().catch(() => ({}))) as {
    code?: number;
    msg?: string;
    tenant_access_token?: string;
  };
  if (!res.ok || data.code !== 0 || !data.tenant_access_token) {
    const msg = data.msg || `HTTP ${res.status}`;
    if (data.code === 10003 || data.code === 10014 || res.status === 401) {
      fail("auth_invalid", `Feishu/Lark authentication failed: ${msg}`);
    }
    fail("auth_invalid", `Could not obtain tenant_access_token: ${msg}`);
  }
  return data.tenant_access_token;
}

async function feishuGet<T>(
  base: string,
  pathWithQuery: string,
  token: string,
  fail: PluginFailFn,
  signal: AbortSignal
): Promise<T> {
  const maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const res = await fetch(`${base}${pathWithQuery}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=utf-8",
      },
      signal,
    });
    if (res.status === 429 && attempt < maxAttempts - 1) {
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
      continue;
    }
    const json = (await res.json().catch(() => ({}))) as {
      code?: number;
      msg?: string;
      data?: T;
    };
    if (res.status === 429) {
      fail("rate_limit", "Feishu/Lark API rate limit reached. Try again shortly.", { retryable: true });
    }
    if (!res.ok || (json.code !== undefined && json.code !== 0)) {
      const msg = json.msg || `HTTP ${res.status}`;
      if (json.code === 99991663 || json.code === 99991661 || res.status === 401) {
        fail("auth_invalid", `Feishu/Lark token rejected: ${msg}`);
      }
      throw new Error(`Feishu API (${json.code ?? res.status}): ${msg}`);
    }
    return (json.data ?? {}) as T;
  }
  fail("rate_limit", "Feishu/Lark API rate limit exceeded.", { retryable: true });
}

async function listWikiSpaces(
  base: string,
  token: string,
  fail: PluginFailFn,
  signal: AbortSignal
): Promise<WikiSpace[]> {
  const spaces: WikiSpace[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 10; page++) {
    if (signal.aborted) break;
    const qs = pageToken
      ? `?page_size=50&page_token=${encodeURIComponent(pageToken)}`
      : "?page_size=50";
    const data = await feishuGet<{ items?: WikiSpace[]; has_more?: boolean; page_token?: string }>(
      base,
      `/wiki/v2/spaces${qs}`,
      token,
      fail,
      signal
    );
    spaces.push(...(data.items ?? []));
    if (!data.has_more || !data.page_token) break;
    pageToken = data.page_token;
  }
  return spaces;
}

async function walkWikiSpace(
  base: string,
  webHost: string,
  token: string,
  space: WikiSpace,
  maxDocs: number,
  collected: DiscoveredDoc[],
  seenDocIds: Set<string>,
  fail: PluginFailFn,
  signal: AbortSignal,
  parentNodeToken?: string,
  depth = 0
): Promise<void> {
  if (depth > 8 || collected.length >= maxDocs || signal.aborted) return;

  let pageToken: string | undefined;
  for (let page = 0; page < 10; page++) {
    if (collected.length >= maxDocs || signal.aborted) break;
    const params = new URLSearchParams({ page_size: "50" });
    if (parentNodeToken) params.set("parent_node_token", parentNodeToken);
    if (pageToken) params.set("page_token", pageToken);

    const data = await feishuGet<{ items?: WikiNode[]; has_more?: boolean; page_token?: string }>(
      base,
      `/wiki/v2/spaces/${encodeURIComponent(space.space_id)}/nodes?${params.toString()}`,
      token,
      fail,
      signal
    );

    for (const node of data.items ?? []) {
      if (collected.length >= maxDocs || signal.aborted) break;
      if (node.obj_type === "docx" && node.obj_token && !seenDocIds.has(node.obj_token)) {
        seenDocIds.add(node.obj_token);
        const editStamp = String(node.obj_edit_time || node.obj_create_time || "");
        collected.push({
          docId: node.obj_token,
          title: (node.title || "Untitled Feishu Doc").trim(),
          url: `${webHost}/wiki/${node.node_token}`,
          spaceName: space.name || space.space_id,
          nodeToken: node.node_token,
          editStamp,
          savedAtIso: parseEpochToIso(node.obj_edit_time || node.obj_create_time),
        });
      }
      if (node.has_child && collected.length < maxDocs) {
        await walkWikiSpace(
          base,
          webHost,
          token,
          space,
          maxDocs,
          collected,
          seenDocIds,
          fail,
          signal,
          node.node_token,
          depth + 1
        );
      }
    }

    if (!data.has_more || !data.page_token) break;
    pageToken = data.page_token;
  }
}

async function fetchDocxBlocks(
  base: string,
  docId: string,
  token: string,
  fail: PluginFailFn,
  signal: AbortSignal
): Promise<FeishuBlock[]> {
  const blocks: FeishuBlock[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 15; page++) {
    if (signal.aborted) break;
    const qs = pageToken
      ? `?page_size=500&page_token=${encodeURIComponent(pageToken)}`
      : "?page_size=500";
    const data = await feishuGet<{ items?: FeishuBlock[]; has_more?: boolean; page_token?: string }>(
      base,
      `/docx/v1/documents/${encodeURIComponent(docId)}/blocks${qs}`,
      token,
      fail,
      signal
    );
    blocks.push(...(data.items ?? []));
    if (!data.has_more || !data.page_token) break;
    pageToken = data.page_token;
  }
  return blocks;
}

async function fetchDocxMetadata(
  base: string,
  docId: string,
  token: string,
  fail: PluginFailFn,
  signal: AbortSignal
): Promise<{ title?: string; revision_id?: number }> {
  const data = await feishuGet<{ document?: { title?: string; revision_id?: number } }>(
    base,
    `/docx/v1/documents/${encodeURIComponent(docId)}`,
    token,
    fail,
    signal
  );
  return data.document ?? {};
}

const plugin: SottleSourcePlugin<FeishuConfig, FeishuSecrets> = {
  async validate({ config, secrets, signal, fail }) {
    const appId = (config.appId || "").trim();
    const appSecret = (secrets.appSecret || "").trim();
    if (!appId || !appSecret) {
      fail("config_invalid", "Enter both App ID and App Secret from the Feishu / Lark Open Platform.");
    }

    const { api, label } = apiBase(config.region);
    const token = await fetchTenantToken(api, appId, appSecret, fail, signal);

    const directRefs = parseFeishuDocumentRefs(config.documentUrls);
    let spaceCount = 0;
    try {
      const spaces = await listWikiSpaces(api, token, fail, signal);
      spaceCount = spaces.length;
    } catch {
      // Wiki scope might not be granted when syncing standalone documentUrls only
    }

    if (spaceCount > 0) {
      return {
        summary: `${label} connected · ${spaceCount} accessible Wiki space${spaceCount === 1 ? "" : "s"}${directRefs.length > 0 ? ` + ${directRefs.length} direct link(s)` : ""}`,
      };
    }
    if (directRefs.length > 0) {
      return {
        summary: `${label} connected · ${directRefs.length} direct doc/wiki link${directRefs.length === 1 ? "" : "s"} configured`,
      };
    }
    return {
      summary: `${label} connected · 0 Wiki spaces visible yet (add app as Wiki Space member or paste Doc URLs)`,
    };
  },

  async sync({ config, secrets, cursor, mode, signal, emit, progress, log, fail }) {
    const appId = (config.appId || "").trim();
    const appSecret = (secrets.appSecret || "").trim();
    if (!appId || !appSecret) {
      fail("config_invalid", "Enter both App ID and App Secret first.");
    }

    const { api, webHost, label } = apiBase(config.region);
    const maxDocs = Math.min(1000, Math.max(10, Number(config.maxDocs) || 150));

    progress({ completed: 0, message: `Authenticating with ${label}…` });
    const token = await fetchTenantToken(api, appId, appSecret, fail, signal);

    let prevMap: Record<string, string> = {};
    if (mode !== "full" && cursor) {
      try {
        const parsed = JSON.parse(cursor);
        if (parsed && typeof parsed === "object") {
          prevMap = parsed as Record<string, string>;
        }
      } catch {
        prevMap = {};
      }
    }

    const discovered: DiscoveredDoc[] = [];
    const seenDocIds = new Set<string>();

    // 1. Resolve any explicitly pasted /wiki/... or /docx/... URLs or tokens
    const directRefs = parseFeishuDocumentRefs(config.documentUrls);
    for (const ref of directRefs) {
      if (discovered.length >= maxDocs || signal.aborted) break;
      try {
        if (ref.kind === "wiki") {
          const data = await feishuGet<{ node?: WikiNode }>(
            api,
            `/wiki/v2/spaces/get_node?token=${encodeURIComponent(ref.token)}`,
            token,
            fail,
            signal
          );
          const node = data.node;
          if (node && node.obj_type === "docx" && node.obj_token && !seenDocIds.has(node.obj_token)) {
            seenDocIds.add(node.obj_token);
            discovered.push({
              docId: node.obj_token,
              title: (node.title || "Untitled Wiki Doc").trim(),
              url: ref.rawUrl || `${webHost}/wiki/${node.node_token}`,
              spaceName: node.space_id,
              nodeToken: node.node_token,
              editStamp: String(node.obj_edit_time || node.obj_create_time || ""),
              savedAtIso: parseEpochToIso(node.obj_edit_time || node.obj_create_time),
            });
          }
          if (node?.has_child && node.space_id) {
            await walkWikiSpace(
              api,
              webHost,
              token,
              { space_id: node.space_id, name: node.title },
              maxDocs,
              discovered,
              seenDocIds,
              fail,
              signal,
              node.node_token,
              1
            );
          }
        } else if (!seenDocIds.has(ref.token)) {
          const meta = await fetchDocxMetadata(api, ref.token, token, fail, signal);
          seenDocIds.add(ref.token);
          discovered.push({
            docId: ref.token,
            title: (meta.title || `Doc ${ref.token.slice(0, 8)}`).trim(),
            url: ref.rawUrl || `${webHost}/docx/${ref.token}`,
            editStamp: meta.revision_id !== undefined ? `rev:${meta.revision_id}` : "",
            savedAtIso: new Date().toISOString(),
          });
        }
      } catch (err) {
        log(`Skipped direct ref ${ref.token}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    // 2. Discover accessible Wiki spaces (unless only direct URLs were supplied and no spaces exist)
    const explicitSpaceIds = new Set(
      (config.spaceIds || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );

    if (discovered.length < maxDocs && (explicitSpaceIds.size > 0 || directRefs.length === 0)) {
      progress({ completed: 0, message: `Listing ${label} Wiki spaces…` });
      try {
        const spaces = await listWikiSpaces(api, token, fail, signal);
        const targetSpaces =
          explicitSpaceIds.size > 0
            ? spaces.filter((s) => explicitSpaceIds.has(s.space_id))
            : spaces;

        for (const space of targetSpaces) {
          if (discovered.length >= maxDocs || signal.aborted) break;
          progress({ completed: discovered.length, message: `Scanning Wiki: ${space.name || space.space_id}…` });
          await walkWikiSpace(
            api,
            webHost,
            token,
            space,
            maxDocs,
            discovered,
            seenDocIds,
            fail,
            signal
          );
        }
      } catch (err) {
        if (discovered.length === 0) {
          fail(
            "auth_invalid",
            `Could not list ${label} Wiki spaces (${err instanceof Error ? err.message : String(err)}). Ensure wiki:wiki:readonly is enabled or paste direct document URLs.`
          );
        }
        log(`Wiki space listing skipped: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    const nextMap: Record<string, string> = { ...prevMap };
    const toFetch = discovered.filter((doc) => {
      if (mode === "full") return true;
      const prev = prevMap[doc.docId];
      if (!prev) return true;
      if (!doc.editStamp) return true;
      return doc.editStamp !== prev;
    });

    log(`Discovered ${discovered.length} ${label} doc(s), ${toFetch.length} to sync`);
    if (toFetch.length === 0) {
      progress({ completed: 0, total: 0, message: `${label} is up to date (${discovered.length} docs)` });
      return { cursor: JSON.stringify(nextMap) };
    }

    let processed = 0;
    let batch: NormalizedItem[] = [];

    for (const doc of toFetch) {
      if (signal.aborted) break;
      let markdown = "";
      try {
        const blocks = await fetchDocxBlocks(api, doc.docId, token, fail, signal);
        markdown = feishuBlocksToMarkdown(blocks);
      } catch (err) {
        log(`Block fetch failed for ${doc.docId}: ${err instanceof Error ? err.message : String(err)}`);
        // Fallback to raw_content endpoint if blocks fails
        try {
          const raw = await feishuGet<{ content?: string }>(
            api,
            `/docx/v1/documents/${encodeURIComponent(doc.docId)}/raw_content`,
            token,
            fail,
            signal
          );
          markdown = (raw.content || "").trim();
        } catch {
          // Keep empty fallback
        }
      }

      const description = extractFeishuSummary(markdown);
      const fields = [{ label: "Platform", value: label }];
      if (doc.spaceName) {
        fields.push({ label: "Wiki", value: doc.spaceName });
      }

      const tags: string[] = [label];
      if (doc.spaceName && doc.spaceName !== doc.docId) {
        tags.push(doc.spaceName);
      }

      batch.push({
        sourceId: doc.docId,
        identifier: doc.spaceName ? `${doc.spaceName} / ${doc.title}` : doc.title,
        url: doc.url,
        title: doc.title,
        description,
        primaryLanguage: label,
        savedAt: doc.savedAtIso,
        rawContent: markdown || `# ${doc.title}`,
        contentFormat: "markdown",
        tags,
        fields,
        actions: [
          { label: `Open in ${label} ↗`, kind: "openURL", target: doc.url },
        ],
      });

      nextMap[doc.docId] = doc.editStamp || doc.savedAtIso;
      processed += 1;

      if (batch.length >= 10 || processed === toFetch.length) {
        emit(batch);
        batch = [];
      }

      progress({
        completed: processed,
        total: toFetch.length,
        message: `Synced ${processed}/${toFetch.length} ${label} docs…`,
      });
    }

    return { cursor: JSON.stringify(nextMap) };
  },
};

export default plugin;
