export interface NotionRichText {
  type?: string;
  plain_text?: string;
  href?: string | null;
  annotations?: {
    bold?: boolean;
    italic?: boolean;
    strikethrough?: boolean;
    code?: boolean;
  };
  equation?: { expression?: string };
}

export interface NotionBlock {
  id: string;
  type: string;
  has_children?: boolean;
  children?: NotionBlock[];
  [key: string]: unknown;
}

export interface NotionPage {
  id: string;
  url?: string;
  created_time?: string;
  last_edited_time?: string;
  archived?: boolean;
  in_trash?: boolean;
  parent?: {
    type?: string;
    database_id?: string;
    data_source_id?: string;
    page_id?: string;
    workspace?: boolean;
  };
  cover?: {
    type?: string;
    external?: { url?: string };
    file?: { url?: string };
  } | null;
  icon?: {
    type?: string;
    emoji?: string;
  } | null;
  properties?: Record<string, any>;
}

export function renderRichText(segments?: NotionRichText[] | null): string {
  if (!Array.isArray(segments) || segments.length === 0) return "";
  return segments
    .map((seg) => {
      if (seg.type === "equation" && seg.equation?.expression) {
        return `$${seg.equation.expression}$`;
      }
      let text = seg.plain_text ?? "";
      if (!text) return "";
      const ann = seg.annotations;
      if (ann?.code) {
        text = `\`${text.replace(/`/g, "\\`")}\``;
      } else {
        if (ann?.bold) text = `**${text}**`;
        if (ann?.italic) text = `*${text}*`;
        if (ann?.strikethrough) text = `~~${text}~~`;
      }
      if (seg.href) {
        return `[${text}](${seg.href})`;
      }
      return text;
    })
    .join("");
}

export function extractPageTitle(page: NotionPage): string {
  const props = page.properties ?? {};
  for (const prop of Object.values(props)) {
    if (prop && prop.type === "title" && Array.isArray(prop.title)) {
      const title = prop.title.map((t: NotionRichText) => t.plain_text ?? "").join("").trim();
      if (title) return title;
    }
  }
  return "Untitled Notion Page";
}

export function extractPageTags(page: NotionPage): string[] {
  const props = page.properties ?? {};
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const prop of Object.values(props)) {
    if (!prop) continue;
    if (prop.type === "multi_select" && Array.isArray(prop.multi_select)) {
      for (const opt of prop.multi_select) {
        const name = String(opt?.name ?? "").trim();
        if (name && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          tags.push(name);
        }
      }
    } else if (prop.type === "select" && prop.select?.name) {
      const name = String(prop.select.name).trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        tags.push(name);
      }
    } else if (prop.type === "status" && prop.status?.name) {
      const name = String(prop.status.name).trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        tags.push(name);
      }
    }
  }
  return tags.slice(0, 10);
}

export function extractPageCover(page: NotionPage): string | undefined {
  if (!page.cover) return undefined;
  if (page.cover.type === "external" && page.cover.external?.url) {
    return page.cover.external.url;
  }
  if (page.cover.type === "file" && page.cover.file?.url) {
    return page.cover.file.url;
  }
  return undefined;
}

export function extractPageReferenceUrl(page: NotionPage): string | undefined {
  const props = page.properties ?? {};
  for (const prop of Object.values(props)) {
    if (prop && prop.type === "url" && typeof prop.url === "string" && prop.url.trim()) {
      return prop.url.trim();
    }
  }
  return undefined;
}

export function blocksToMarkdown(blocks: NotionBlock[], indentLevel = 0): string {
  const lines: string[] = [];
  const indent = "  ".repeat(indentLevel);

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const type = block.type;
    const data = (block[type] ?? {}) as Record<string, any>;
    const text = renderRichText(data.rich_text as NotionRichText[] | undefined);
    const children = Array.isArray(block.children) ? block.children : [];

    switch (type) {
      case "heading_1":
        if (text) lines.push(`# ${text}`, "");
        break;
      case "heading_2":
        if (text) lines.push(`## ${text}`, "");
        break;
      case "heading_3":
        if (text) lines.push(`### ${text}`, "");
        break;
      case "paragraph":
        if (text) lines.push(`${indent}${text}`, "");
        if (children.length > 0) lines.push(blocksToMarkdown(children, indentLevel + 1), "");
        break;
      case "bulleted_list_item":
        lines.push(`${indent}- ${text}`);
        if (children.length > 0) lines.push(blocksToMarkdown(children, indentLevel + 1));
        break;
      case "numbered_list_item":
        lines.push(`${indent}1. ${text}`);
        if (children.length > 0) lines.push(blocksToMarkdown(children, indentLevel + 1));
        break;
      case "to_do": {
        const checked = data.checked ? "x" : " ";
        lines.push(`${indent}- [${checked}] ${text}`);
        if (children.length > 0) lines.push(blocksToMarkdown(children, indentLevel + 1));
        break;
      }
      case "quote":
        if (text) {
          lines.push(
            ...text.split("\n").map((l) => `${indent}> ${l}`),
            ""
          );
        }
        if (children.length > 0) {
          lines.push(
            ...blocksToMarkdown(children, 0)
              .split("\n")
              .map((l) => `${indent}> ${l}`),
            ""
          );
        }
        break;
      case "callout": {
        const icon = data.icon?.emoji ? `${data.icon.emoji} ` : "";
        if (text) lines.push(`${indent}> ${icon}${text}`);
        if (children.length > 0) {
          lines.push(
            ...blocksToMarkdown(children, 0)
              .split("\n")
              .map((l) => `${indent}> ${l}`)
          );
        }
        lines.push("");
        break;
      }
      case "code": {
        const lang = String(data.language ?? "").toLowerCase().replace(/\s+/g, "");
        const fenceLang = lang === "plain text" || lang === "plaintext" ? "" : lang;
        const rawCode = Array.isArray(data.rich_text)
          ? data.rich_text.map((s: NotionRichText) => s.plain_text ?? "").join("")
          : "";
        lines.push(`\`\`\`${fenceLang}`, rawCode, "```", "");
        break;
      }
      case "equation":
        if (data.expression) {
          lines.push("$$", String(data.expression), "$$", "");
        }
        break;
      case "divider":
        lines.push("---", "");
        break;
      case "toggle": {
        const inner = children.length > 0 ? blocksToMarkdown(children, 0) : "";
        lines.push(`<details><summary>${text || "Details"}</summary>`, "", inner, "</details>", "");
        break;
      }
      case "bookmark":
      case "embed":
      case "link_preview": {
        const url = String(data.url ?? "").trim();
        const caption = renderRichText(data.caption as NotionRichText[] | undefined);
        if (url) lines.push(`[${caption || url}](${url})`, "");
        break;
      }
      case "image": {
        const url = data.type === "external" ? data.external?.url : data.file?.url;
        const caption = renderRichText(data.caption as NotionRichText[] | undefined);
        if (url) lines.push(`![${caption || "image"}](${url})`, "");
        break;
      }
      case "table": {
        const rows = children.filter((c) => c.type === "table_row");
        if (rows.length > 0) {
          const parsedRows = rows.map((row) => {
            const cells = ((row.table_row as { cells?: NotionRichText[][] })?.cells ?? []).map((cell) =>
              renderRichText(cell).replace(/\|/g, "\\|").replace(/\n/g, " ")
            );
            return cells;
          });
          const header = parsedRows[0] ?? [];
          if (header.length > 0) {
            lines.push(`| ${header.join(" | ")} |`);
            lines.push(`| ${header.map(() => "---").join(" | ")} |`);
            for (const r of parsedRows.slice(1)) {
              const padded = header.map((_, idx) => r[idx] ?? "");
              lines.push(`| ${padded.join(" | ")} |`);
            }
            lines.push("");
          }
        }
        break;
      }
      case "child_page":
        if (data.title) lines.push(`- **${data.title}** *(subpage)*`);
        break;
      case "child_database":
        if (data.title) lines.push(`- **${data.title}** *(database)*`);
        break;
      default:
        if (text) lines.push(`${indent}${text}`, "");
        break;
    }
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function extractFirstSummary(markdown: string): string | undefined {
  const block = markdown
    .replace(/```[\s\S]*?```/g, "")
    .split(/\n\n+/)
    .map((s) => s.trim())
    .find((s) => s && !s.startsWith("#") && !s.startsWith("---") && !s.startsWith("![") && !s.startsWith("|"));
  if (!block) return undefined;
  const plain = block
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`~>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length < 10) return undefined;
  return plain.length > 220 ? `${plain.slice(0, 217)}…` : plain;
}
