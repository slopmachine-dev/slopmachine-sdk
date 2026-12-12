// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  buildSandboxedSvgDocument,
  hasExternalSvgResources,
  prepareInlineSvgMarkup,
  sanitizeSvgMarkup,
} from "../src/index";

describe("layered SVG sanitization and external resource detection", () => {
  it("detects externalized raster <image> layers and @import fonts without flagging plain vectors", () => {
    expect(
      hasExternalSvgResources(
        '<svg viewBox="0 0 100 100"><path d="M0 0h10v10z"/></svg>',
      ),
    ).toBe(false);
    expect(
      hasExternalSvgResources(
        '<svg viewBox="0 0 100 100"><image href="data:image/png;base64,AAAA" /></svg>',
      ),
    ).toBe(false);
    expect(
      hasExternalSvgResources(
        '<svg viewBox="0 0 100 100"><image href="https://storage.googleapis.com/bucket/layer0.png" /></svg>',
      ),
    ).toBe(true);
    expect(
      hasExternalSvgResources(
        '<svg viewBox="0 0 100 100"><image xlink:href="https://cdn.slopmachine.dev/l.webp" /></svg>',
      ),
    ).toBe(true);
    expect(
      hasExternalSvgResources(
        `<svg viewBox="0 0 100 100"><style>@import url('https://fonts.googleapis.com/css2?family=Inter');</style></svg>`,
      ),
    ).toBe(true);
  });

  it("keeps external Cloud Storage <image> layers, <text>, and safe SMIL while stripping active threats", () => {
    const raw = `<svg width="800" height="200">
      <style>@import url('https://fonts.googleapis.com/css2?family=Inter');</style>
      <g id="bg"><image href="https://storage.googleapis.com/bucket/clean-plate.png" x="0" y="0" width="800" height="200" onload="alert(1)" /></g>
      <text x="20" y="60">HELLO WORLD</text>
      <rect x="0" y="0" width="10" height="10"><animate attributeName="opacity" from="0" to="1" dur="1s" /><set attributeName="href" to="javascript:alert(2)" /></rect>
      <script>alert(3)</script>
      <foreignObject width="100" height="100"><div>bad</div></foreignObject>
      <a href="javascript:alert(4)"><text x="10" y="10">x</text></a>
    </svg>`;

    const sanitized = sanitizeSvgMarkup(raw);
    expect(sanitized).toContain(
      'href="https://storage.googleapis.com/bucket/clean-plate.png"',
    );
    expect(sanitized).toContain("HELLO WORLD");
    expect(sanitized).toContain('attributeName="opacity"');
    expect(sanitized).not.toMatch(
      /<script|foreignObject|onload=|javascript:|attributeName="href"/i,
    );

    const prepared = prepareInlineSvgMarkup(raw, { objectFit: "cover" });
    expect(prepared).toContain('viewBox="0 0 800 200"');
    expect(prepared).toContain('preserveAspectRatio="xMidYMid slice"');
    expect(prepared).toContain('width="100%"');
    expect(prepared).toContain('height="100%"');
  });

  it("wraps sanitized layered SVGs in a standalone document for a sandboxed iframe", () => {
    const raw = `<svg width="400" height="100"><style>.cls-1{fill:red}</style><image href="https://storage.googleapis.com/b/l.png" /><script>alert(1)</script></svg>`;
    const doc = buildSandboxedSvgDocument(raw);
    expect(doc.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(doc).toContain(".cls-1{fill:red}");
    expect(doc).toContain('href="https://storage.googleapis.com/b/l.png"');
    expect(doc).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(doc).not.toMatch(/<script/i);
    expect(buildSandboxedSvgDocument("")).toBe("");
  });
});
