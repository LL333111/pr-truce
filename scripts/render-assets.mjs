// Generates the README hero images (light + dark) from one template.
// Usage: node scripts/render-assets.mjs
import { writeFileSync } from "node:fs";

const THEMES = {
  light: {
    bg: "#ffffff", panel: "#f6f8fa", card: "#ffffff", border: "#d0d7de", text: "#1f2328", muted: "#656d76",
    faint: "#8c959f", red: "#cf222e", redBg: "#ffebe9", green: "#1a7f37", greenBg: "#dafbe1",
    amber: "#9a6700", amberBg: "#fff8c5", blue: "#0969da", blueBg: "#ddf4ff", grayBg: "#eaeef2", accent: "#8250df",
  },
  dark: {
    bg: "#0d1117", panel: "#161b22", card: "#0d1117", border: "#30363d", text: "#e6edf3", muted: "#8d96a0",
    faint: "#6e7681", red: "#ff7b72", redBg: "#3c1618", green: "#3fb950", greenBg: "#12261e",
    amber: "#d29922", amberBg: "#2e2410", blue: "#58a6ff", blueBg: "#0c2d6b", grayBg: "#21262d", accent: "#a371f7",
  },
};

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// The 23 comments on an example PR (7 shown), and where pr-truce puts them.
const BEFORE = [
  { who: "coderabbitai", tag: "Critical", tone: "red", text: "Race in refill() can double-spend tokens" },
  { who: "gemini-code-assist", tag: "medium", tone: "amber", text: "Consider caching the parsed config" },
  { who: "copilot", tag: "no rating", tone: "gray", text: "Extract the backoff loop into a helper" },
  { who: "bob", tag: "blocking", tone: "red", text: "Split the retry worker into an async queue", human: true },
  { who: "coderabbitai", tag: "Trivial", tone: "gray", text: "Typo in the log message" },
  { who: "gemini-code-assist", tag: "low", tone: "gray", text: "Unused import in limiter.ts" },
  { who: "copilot", tag: "no rating", tone: "gray", text: "Add a docstring to retry()" },
];

function badge(t, x, y, label, tone, anchorRight = false) {
  const fg = { red: t.red, amber: t.amber, gray: t.muted, green: t.green, blue: t.blue }[tone];
  const bg = { red: t.redBg, amber: t.amberBg, gray: t.grayBg, green: t.greenBg, blue: t.blueBg }[tone];
  const w = Math.round(label.length * 6.4 + 14);
  const bx = anchorRight ? x - w : x;
  return `<rect x="${bx}" y="${y}" width="${w}" height="18" rx="9" fill="${bg}"/>` +
    `<text x="${bx + w / 2}" y="${y + 12.5}" text-anchor="middle" fill="${fg}" font-size="10.5" font-weight="600" font-family="${SANS}">${esc(label)}</text>`;
}

function avatar(t, cx, cy, who, human) {
  const initials = human ? who[0].toUpperCase() : who === "coderabbitai" ? "CR" : who === "copilot" ? "Co" : "Ge";
  const fill = human ? t.blueBg : t.grayBg;
  const fg = human ? t.blue : t.muted;
  return `<circle cx="${cx}" cy="${cy}" r="11" fill="${fill}"/>` +
    `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="${fg}" font-size="9" font-weight="700" font-family="${SANS}">${initials}</text>`;
}

function hero(t) {
  const W = 880, H = 450;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Before: 23 AI and human review comments in one undifferentiated list. After: one pr-truce comment with 2 must-fix items, and the rest folded away.">`);
  out.push(`<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>`);

  // ---- Before panel
  const L = 24, PW = 372, top = 24;
  out.push(`<rect x="${L}" y="${top}" width="${PW}" height="${H - 48}" rx="10" fill="${t.panel}" stroke="${t.border}"/>`);
  out.push(`<text x="${L + 18}" y="${top + 30}" fill="${t.muted}" font-size="11" font-weight="700" letter-spacing="1.2" font-family="${SANS}">BEFORE</text>`);
  out.push(`<text x="${L + 18}" y="${top + 52}" fill="${t.text}" font-size="16" font-weight="700" font-family="${SANS}">23 review comments. Which ones block?</text>`);
  let y = top + 74;
  for (const c of BEFORE) {
    out.push(`<rect x="${L + 12}" y="${y}" width="${PW - 24}" height="38" rx="7" fill="${t.card}" stroke="${t.border}"/>`);
    out.push(avatar(t, L + 32, y + 19, c.who, c.human));
    out.push(`<text x="${L + 50}" y="${y + 15}" fill="${t.muted}" font-size="10.5" font-weight="600" font-family="${SANS}">${esc(c.who)}</text>`);
    out.push(`<text x="${L + 50}" y="${y + 30}" fill="${t.text}" font-size="12" font-family="${SANS}">${esc(c.text)}</text>`);
    out.push(badge(t, L + PW - 22, y + 10, c.tag, c.tone, true));
    y += 42;
  }
  out.push(`<text x="${L + PW / 2}" y="${y + 16}" text-anchor="middle" fill="${t.faint}" font-size="11.5" font-family="${SANS}">+ 16 more, and a fresh batch on every push</text>`);

  // ---- Arrow
  const ax = L + PW + 12, aw = 60, ay = H / 2;
  out.push(`<line x1="${ax + 6}" y1="${ay}" x2="${ax + aw - 10}" y2="${ay}" stroke="${t.accent}" stroke-width="2.5" stroke-linecap="round"/>`);
  out.push(`<path d="M ${ax + aw - 18} ${ay - 7} L ${ax + aw - 9} ${ay} L ${ax + aw - 18} ${ay + 7}" fill="none" stroke="${t.accent}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`);
  out.push(`<text x="${ax + aw / 2}" y="${ay - 14}" text-anchor="middle" fill="${t.accent}" font-size="10.5" font-weight="700" font-family="${MONO}">pr-truce</text>`);

  // ---- After panel: the sticky comment
  const R = ax + aw + 8, RW = W - R - 24;
  out.push(`<rect x="${R}" y="${top}" width="${RW}" height="${H - 48}" rx="10" fill="${t.panel}" stroke="${t.border}"/>`);
  out.push(`<text x="${R + 18}" y="${top + 30}" fill="${t.muted}" font-size="11" font-weight="700" letter-spacing="1.2" font-family="${SANS}">AFTER</text>`);
  out.push(`<text x="${R + 18}" y="${top + 52}" fill="${t.text}" font-size="16" font-weight="700" font-family="${SANS}">One comment. Two things to fix.</text>`);

  const cx = R + 12, cw = RW - 24, cy = top + 70;
  out.push(`<rect x="${cx}" y="${cy}" width="${cw}" height="${H - 48 - 70 - 14}" rx="8" fill="${t.card}" stroke="${t.border}"/>`);
  out.push(`<text x="${cx + 16}" y="${cy + 28}" fill="${t.text}" font-size="13.5" font-weight="700" font-family="${SANS}">PR Truce · Round 1/3 · 2 blocking left</text>`);
  out.push(`<text x="${cx + 16}" y="${cy + 50}" fill="${t.muted}" font-size="11.5" font-family="${SANS}"><tspan font-weight="700" fill="${t.text}">Next:</tspan> waiting on author <tspan fill="${t.blue}">@alice</tspan>, then <tspan fill="${t.blue}">@bob</tspan> re-reviews</text>`);
  out.push(`<line x1="${cx + 16}" y1="${cy + 64}" x2="${cx + cw - 16}" y2="${cy + 64}" stroke="${t.border}"/>`);

  out.push(`<text x="${cx + 16}" y="${cy + 88}" fill="${t.red}" font-size="12.5" font-weight="700" font-family="${SANS}">Must fix (2)</text>`);
  const must = [
    { text: "Race in refill() can double-spend tokens", src: "coderabbitai · Critical" },
    { text: "Split the retry worker into an async queue", src: "@bob · blocking" },
  ];
  let my = cy + 100;
  for (const m of must) {
    out.push(`<rect x="${cx + 16}" y="${my}" width="${cw - 32}" height="40" rx="6" fill="${t.redBg}"/>`);
    out.push(`<rect x="${cx + 28}" y="${my + 13}" width="13" height="13" rx="3" fill="none" stroke="${t.red}" stroke-width="1.6"/>`);
    out.push(`<text x="${cx + 52}" y="${my + 17}" fill="${t.text}" font-size="12" font-weight="600" font-family="${SANS}">${esc(m.text)}</text>`);
    out.push(`<text x="${cx + 52}" y="${my + 32}" fill="${t.muted}" font-size="10.5" font-family="${SANS}">${esc(m.src)}</text>`);
    my += 46;
  }

  const folded = [
    ["AI suggestions — medium / unrated", "12"],
    ["Non-blocking / nits", "8"],
    ["Deferred to follow-up issues", "1"],
  ];
  my += 8;
  for (const [label, n] of folded) {
    out.push(`<text x="${cx + 18}" y="${my + 12}" fill="${t.faint}" font-size="10" font-family="${SANS}">▸</text>`);
    out.push(`<text x="${cx + 32}" y="${my + 12}" fill="${t.muted}" font-size="12" font-family="${SANS}">${esc(label)}</text>`);
    out.push(badge(t, cx + cw - 16, my, n, "gray", true));
    my += 26;
  }
  out.push(badge(t, cx + 16, my + 8, "✕  PR Truce Gate · 2 blocking left", "red"));

  out.push(`</svg>`);
  return out.join("\n");
}

for (const [name, t] of Object.entries(THEMES)) {
  writeFileSync(new URL(`../assets/hero-${name}.svg`, import.meta.url), hero(t) + "\n");
}
console.log("Wrote assets/hero-light.svg, assets/hero-dark.svg");
