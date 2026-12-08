import { describe, expect, test } from "bun:test";
import {
  blocksToMarkdown,
  extractFirstSummary,
  extractPageCover,
  extractPageTags,
  extractPageTitle,
  renderRichText,
  type NotionBlock,
  type NotionPage,
} from "../src/markdown.ts";

describe("sottle-source-notion markdown converter", () => {
  test("extracts page title, select/multi_select tags, and cover image", () => {
    const page: NotionPage = {
      id: "1234-5678",
      cover: { type: "external", external: { url: "https://example.com/cover.png" } },
      properties: {
        Name: { type: "title", title: [{ plain_text: "Design Tokens RFC" }] },
        Tags: { type: "multi_select", multi_select: [{ name: "Design" }, { name: "Systems" }] },
        Status: { type: "status", status: { name: "Published" } },
      },
    };
    expect(extractPageTitle(page)).toBe("Design Tokens RFC");
    expect(extractPageTags(page)).toEqual(["Design", "Systems", "Published"]);
    expect(extractPageCover(page)).toBe("https://example.com/cover.png");
  });

  test("converts headings, lists, todos, code, callouts, toggles, and GFM tables", () => {
    const blocks: NotionBlock[] = [
      { id: "1", type: "heading_1", heading_1: { rich_text: [{ plain_text: "Architecture" }] } },
      {
        id: "2",
        type: "paragraph",
        paragraph: {
          rich_text: [
            { plain_text: "Use " },
            { plain_text: "NDJSON", annotations: { code: true } },
            { plain_text: " over " },
            { plain_text: "stdio", annotations: { bold: true }, href: "https://sottle.mageek.build" },
            { plain_text: "." },
          ],
        },
      },
      {
        id: "3",
        type: "to_do",
        to_do: { checked: true, rich_text: [{ plain_text: "Ship Obsidian plugin" }] },
      },
      {
        id: "4",
        type: "code",
        code: { language: "swift", rich_text: [{ plain_text: "struct Plugin {}" }] },
      },
      {
        id: "5",
        type: "table",
        children: [
          {
            id: "r1",
            type: "table_row",
            table_row: { cells: [[{ plain_text: "Plugin" }], [{ plain_text: "Mode" }]] },
          },
          {
            id: "r2",
            type: "table_row",
            table_row: { cells: [[{ plain_text: "Notion" }], [{ plain_text: "API" }]] },
          },
        ],
      },
    ];

    const md = blocksToMarkdown(blocks);
    expect(md).toContain("# Architecture");
    expect(md).toContain("Use `NDJSON` over [**stdio**](https://sottle.mageek.build).");
    expect(md).toContain("- [x] Ship Obsidian plugin");
    expect(md).toContain("```swift\nstruct Plugin {}\n```");
    expect(md).toContain("| Plugin | Mode |\n| --- | --- |\n| Notion | API |");
    expect(extractFirstSummary(md)).toContain("Use NDJSON over stdio.");
    expect(renderRichText([{ type: "equation", equation: { expression: "E=mc^2" } }])).toBe("$E=mc^2$");
  });
});
