export interface FeishuTextElement {
  text_run?: {
    content?: string;
    text_element_style?: {
      bold?: boolean;
      italic?: boolean;
      strikethrough?: boolean;
      inline_code?: boolean;
      link?: { url?: string };
    };
  };
  equation?: { content?: string };
  mention_doc?: { title?: string; url?: string; token?: string };
  mention_user?: { user_id?: string };
}

export interface FeishuTextContainer {
  elements?: FeishuTextElement[];
  style?: {
    language?: number;
    done?: boolean;
  };
}

export interface FeishuBlock {
  block_id: string;
  parent_id?: string;
  children?: string[];
  block_type?: number;
  page?: FeishuTextContainer;
  text?: FeishuTextContainer;
  heading1?: FeishuTextContainer;
  heading2?: FeishuTextContainer;
  heading3?: FeishuTextContainer;
  heading4?: FeishuTextContainer;
  heading5?: FeishuTextContainer;
  heading6?: FeishuTextContainer;
  heading7?: FeishuTextContainer;
  heading8?: FeishuTextContainer;
  heading9?: FeishuTextContainer;
  bullet?: FeishuTextContainer;
  ordered?: FeishuTextContainer;
  code?: FeishuTextContainer;
  quote?: FeishuTextContainer;
  todo?: FeishuTextContainer;
  callout?: { emoji_id?: string };
  divider?: Record<string, unknown>;
  quote_container?: Record<string, unknown>;
  table?: {
    cells?: string[];
    property?: { row_size?: number; column_size?: number };
  };
  table_cell?: Record<string, unknown>;
  [key: string]: unknown;
}

const FEISHU_CODE_LANGS: Record<number, string> = {
  1: "",
  2: "abap",
  7: "bash",
  9: "c",
  10: "csharp",
  11: "cpp",
  12: "css",
  15: "dart",
  18: "dockerfile",
  22: "go",
  24: "graphql",
  25: "html",
  29: "java",
  30: "javascript",
  32: "json",
  34: "kotlin",
  38: "lua",
  39: "markdown",
  43: "objective-c",
  47: "php",
  49: "python",
  52: "ruby",
  53: "rust",
  55: "shell",
  56: "sql",
  60: "swift",
  62: "toml",
  63: "typescript",
  66: "xml",
  67: "yaml",
};

function decodeUrlSafe(raw?: string): string | null {
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function renderFeishuElements(elements?: FeishuTextElement[]): string {
  if (!Array.isArray(elements) || elements.length === 0) return "";
  return elements
    .map((el) => {
      if (el.equation?.content) {
        return `$${el.equation.content.trim()}$`;
      }
      if (el.mention_doc) {
        const label = el.mention_doc.title || el.mention_doc.token || "Document";
        const url = decodeUrlSafe(el.mention_doc.url);
        return url ? `[${label}](${url})` : `**${label}**`;
      }
      if (el.text_run) {
        let text = el.text_run.content ?? "";
        if (!text) return "";
        const style = el.text_run.text_element_style;
        if (style?.inline_code) {
          text = `\`${text.replace(/`/g, "\\`")}\``;
        } else {
          if (style?.bold) text = `**${text}**`;
          if (style?.italic) text = `*${text}*`;
          if (style?.strikethrough) text = `~~${text}~~`;
        }
        const link = decodeUrlSafe(style?.link?.url);
        if (link) {
          return `[${text}](${link})`;
        }
        return text;
      }
      return "";
    })
    .join("");
}

function renderRawCodeText(elements?: FeishuTextElement[]): string {
  if (!Array.isArray(elements)) return "";
  return elements.map((el) => el.text_run?.content ?? "").join("");
}

export function feishuBlocksToMarkdown(blocks: FeishuBlock[]): string {
  if (!Array.isArray(blocks) || blocks.length === 0) return "";

  const byId = new Map<string, FeishuBlock>();
  for (const b of blocks) {
    if (b?.block_id) byId.set(b.block_id, b);
  }

  // Locate root page block (or fall back to top-level blocks)
  const root = blocks.find((b) => b.page || b.block_type === 1);
  const topIds = root?.children?.length
    ? root.children
    : blocks
        .filter((b) => !b.parent_id || !byId.has(b.parent_id))
        .map((b) => b.block_id);

  const visited = new Set<string>();

  function renderBlock(id: string, indentLevel: number): string[] {
    if (visited.has(id)) return [];
    visited.add(id);

    const b = byId.get(id);
    if (!b) return [];
    const indent = "  ".repeat(indentLevel);
    const childIds = Array.isArray(b.children) ? b.children : [];

    // Headings 1..9 (key-based detection stays resilient across API revisions)
    for (let lvl = 1; lvl <= 9; lvl++) {
      const h = b[`heading${lvl}`] as FeishuTextContainer | undefined;
      if (h) {
        const text = renderFeishuElements(h.elements).trim();
        const hashes = "#".repeat(Math.min(lvl, 6));
        return text ? [`${hashes} ${text}`, ""] : [];
      }
    }

    if (b.text) {
      const text = renderFeishuElements(b.text.elements).trim();
      const out: string[] = text ? [`${indent}${text}`, ""] : [];
      for (const cid of childIds) out.push(...renderBlock(cid, indentLevel + 1));
      return out;
    }

    if (b.bullet) {
      const text = renderFeishuElements(b.bullet.elements).trim();
      const out: string[] = [`${indent}- ${text}`];
      for (const cid of childIds) out.push(...renderBlock(cid, indentLevel + 1));
      return out;
    }

    if (b.ordered) {
      const text = renderFeishuElements(b.ordered.elements).trim();
      const out: string[] = [`${indent}1. ${text}`];
      for (const cid of childIds) out.push(...renderBlock(cid, indentLevel + 1));
      return out;
    }

    if (b.todo) {
      const text = renderFeishuElements(b.todo.elements).trim();
      const done = b.todo.style?.done ? "x" : " ";
      const out: string[] = [`${indent}- [${done}] ${text}`];
      for (const cid of childIds) out.push(...renderBlock(cid, indentLevel + 1));
      return out;
    }

    if (b.code) {
      const langId = b.code.style?.language ?? 1;
      const lang = FEISHU_CODE_LANGS[langId] ?? "";
      const code = renderRawCodeText(b.code.elements);
      return [`\`\`\`${lang}`, code, "```", ""];
    }

    if (b.quote) {
      const text = renderFeishuElements(b.quote.elements).trim();
      return text ? [...text.split("\n").map((l) => `${indent}> ${l}`), ""] : [];
    }

    if (b.quote_container || b.callout) {
      const innerLines: string[] = [];
      for (const cid of childIds) {
        innerLines.push(...renderBlock(cid, 0));
      }
      const trimmed = innerLines.join("\n").trim();
      if (!trimmed) return [];
      return [...trimmed.split("\n").map((l) => `${indent}> ${l}`), ""];
    }

    if (b.divider) {
      return ["---", ""];
    }

    if (b.table) {
      const cols = b.table.property?.column_size ?? 0;
      const cellIds = b.table.cells ?? childIds;
      if (cols > 0 && cellIds.length > 0) {
        const rows: string[][] = [];
        for (let i = 0; i < cellIds.length; i += cols) {
          const slice = cellIds.slice(i, i + cols);
          const rowTexts = slice.map((cellId) => {
            const cell = byId.get(cellId);
            const parts: string[] = [];
            for (const subId of cell?.children ?? []) {
              parts.push(renderBlock(subId, 0).join(" "));
            }
            return parts
              .join(" ")
              .replace(/\s+/g, " ")
              .replace(/\|/g, "\\|")
              .trim();
          });
          rows.push(rowTexts);
        }
        if (rows.length > 0) {
          const header = rows[0];
          const out = [
            `| ${header.join(" | ")} |`,
            `| ${header.map(() => "---").join(" | ")} |`,
          ];
          for (const r of rows.slice(1)) {
            const padded = header.map((_, idx) => r[idx] ?? "");
            out.push(`| ${padded.join(" | ")} |`);
          }
          out.push("");
          return out;
        }
      }
      return [];
    }

    // Generic container fallback (grid / grid_column / etc.)
    const out: string[] = [];
    for (const cid of childIds) {
      out.push(...renderBlock(cid, indentLevel));
    }
    return out;
  }

  const lines: string[] = [];
  for (const id of topIds) {
    lines.push(...renderBlock(id, 0));
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export interface ParsedFeishuRef {
  kind: "wiki" | "docx";
  token: string;
  rawUrl?: string;
}

export function parseFeishuDocumentRefs(raw?: string): ParsedFeishuRef[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const refs: ParsedFeishuRef[] = [];

  for (const piece of raw.split(/[\s,]+/)) {
    const s = piece.trim();
    if (!s) continue;

    const wikiMatch = s.match(/\/wiki\/([A-Za-z0-9_-]+)/i);
    if (wikiMatch?.[1]) {
      const key = `wiki:${wikiMatch[1]}`;
      if (!seen.has(key)) {
        seen.add(key);
        refs.push({ kind: "wiki", token: wikiMatch[1], rawUrl: s });
      }
      continue;
    }

    const docxMatch = s.match(/\/docx\/([A-Za-z0-9_-]+)/i);
    if (docxMatch?.[1]) {
      const key = `docx:${docxMatch[1]}`;
      if (!seen.has(key)) {
        seen.add(key);
        refs.push({ kind: "docx", token: docxMatch[1], rawUrl: s });
      }
      continue;
    }

    // Bare token (wikcn... vs doxcn... / general docx token)
    if (/^[A-Za-z0-9_-]{12,}$/.test(s)) {
      const kind: "wiki" | "docx" = s.toLowerCase().startsWith("wik") ? "wiki" : "docx";
      const key = `${kind}:${s}`;
      if (!seen.has(key)) {
        seen.add(key);
        refs.push({ kind, token: s });
      }
    }
  }

  return refs;
}

export function extractFeishuSummary(markdown: string): string | undefined {
  const block = markdown
    .replace(/```[\s\S]*?```/g, "")
    .split(/\n\n+/)
    .map((s) => s.trim())
    .find((s) => s && !s.startsWith("#") && !s.startsWith("---") && !s.startsWith("|"));
  if (!block) return undefined;
  const plain = block
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`~>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length < 8) return undefined;
  return plain.length > 220 ? `${plain.slice(0, 217)}…` : plain;
}
