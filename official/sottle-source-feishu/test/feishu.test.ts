import { describe, expect, test } from "bun:test";
import {
  extractFeishuSummary,
  feishuBlocksToMarkdown,
  parseFeishuDocumentRefs,
  type FeishuBlock,
} from "../src/markdown.ts";

describe("sottle-source-feishu converter & link parser", () => {
  test("parses Feishu/Lark wiki and docx URLs as well as bare tokens", () => {
    const refs = parseFeishuDocumentRefs(
      "https://myorg.feishu.cn/wiki/wikcnAbCdEf123456, https://myorg.larksuite.com/docx/doxcnXyZ987654321?from=copy, doxcnBareToken12345"
    );
    expect(refs).toEqual([
      { kind: "wiki", token: "wikcnAbCdEf123456", rawUrl: "https://myorg.feishu.cn/wiki/wikcnAbCdEf123456" },
      {
        kind: "docx",
        token: "doxcnXyZ987654321",
        rawUrl: "https://myorg.larksuite.com/docx/doxcnXyZ987654321?from=copy",
      },
      { kind: "docx", token: "doxcnBareToken12345" },
    ]);
  });

  test("converts Feishu Docx block tree (headings, rich text, todo, code, callout, table) to GFM Markdown", () => {
    const blocks: FeishuBlock[] = [
      { block_id: "root", block_type: 1, page: {}, children: ["h1", "p1", "t1", "c1", "q1", "tbl"] },
      { block_id: "h1", parent_id: "root", heading1: { elements: [{ text_run: { content: "Q4 Architecture" } }] } },
      {
        block_id: "p1",
        parent_id: "root",
        text: {
          elements: [
            { text_run: { content: "Adopt " } },
            { text_run: { content: "Sottle", text_element_style: { bold: true, link: { url: "https%3A%2F%2Fsottle.mageek.build" } } } },
            { text_run: { content: " with " } },
            { text_run: { content: "plugin-runner.mjs", text_element_style: { inline_code: true } } },
            { text_run: { content: "." } },
          ],
        },
      },
      {
        block_id: "t1",
        parent_id: "root",
        todo: { style: { done: true }, elements: [{ text_run: { content: "Ship Feishu Wiki sync" } }] },
      },
      {
        block_id: "c1",
        parent_id: "root",
        code: { style: { language: 63 }, elements: [{ text_run: { content: "export default plugin;" } }] },
      },
      {
        block_id: "q1",
        parent_id: "root",
        callout: { emoji_id: "bulb" },
        children: ["q1_text"],
      },
      {
        block_id: "q1_text",
        parent_id: "q1",
        text: { elements: [{ text_run: { content: "Secrets live in macOS Keychain." } }] },
      },
      {
        block_id: "tbl",
        parent_id: "root",
        table: { property: { row_size: 2, column_size: 2 }, cells: ["tc1", "tc2", "tc3", "tc4"] },
      },
      { block_id: "tc1", parent_id: "tbl", table_cell: {}, children: ["tc1_t"] },
      { block_id: "tc1_t", parent_id: "tc1", text: { elements: [{ text_run: { content: "Source" } }] } },
      { block_id: "tc2", parent_id: "tbl", table_cell: {}, children: ["tc2_t"] },
      { block_id: "tc2_t", parent_id: "tc2", text: { elements: [{ text_run: { content: "Auth" } }] } },
      { block_id: "tc3", parent_id: "tbl", table_cell: {}, children: ["tc3_t"] },
      { block_id: "tc3_t", parent_id: "tc3", text: { elements: [{ text_run: { content: "Feishu" } }] } },
      { block_id: "tc4", parent_id: "tbl", table_cell: {}, children: ["tc4_t"] },
      { block_id: "tc4_t", parent_id: "tc4", text: { elements: [{ text_run: { content: "Tenant Token" } }] } },
    ];

    const md = feishuBlocksToMarkdown(blocks);
    expect(md).toContain("# Q4 Architecture");
    expect(md).toContain("Adopt [**Sottle**](https://sottle.mageek.build) with `plugin-runner.mjs`.");
    expect(md).toContain("- [x] Ship Feishu Wiki sync");
    expect(md).toContain("```typescript\nexport default plugin;\n```");
    expect(md).toContain("> Secrets live in macOS Keychain.");
    expect(md).toContain("| Source | Auth |\n| --- | --- |\n| Feishu | Tenant Token |");
    expect(extractFeishuSummary(md)).toContain("Adopt Sottle with plugin-runner.mjs.");
  });
});
