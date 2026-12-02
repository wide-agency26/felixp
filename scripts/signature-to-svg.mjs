// Unterschrift.pdf (macOS-Vorschau-Signatur) -> public/signature.svg
// Der Content-Stream enthält reine Vektor-Operatoren (m l c h f), kein Rasterbild.
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const buf = fs.readFileSync(path.join(here, "Unterschrift.pdf"));
const s = buf.toString("latin1");

let content = null;
const re = /stream\r?\n/g;
let m;
while ((m = re.exec(s))) {
  const start = m.index + m[0].length;
  const end = s.indexOf("endstream", start);
  try {
    const d = zlib.inflateSync(buf.subarray(start, end)).toString("latin1");
    if (/\sm\s/.test(d) && /\sc\s/.test(d) && /\/Cs1 cs/.test(d)) {
      content = d;
      break;
    }
  } catch {}
}
if (!content) throw new Error("Kein Pfad-Stream gefunden");

const tok = content.split(/\s+/).filter(Boolean);
const stack = [];
const subs = [];
let cur = null;
let d = "";
let pts = [];
const fmt = (n) => (Math.round(n * 100) / 100).toString();
const P = (x, y) => {
  pts.push([x, y]);
  return [x, y];
};
for (const t of tok) {
  if (/^-?[\d.]+$/.test(t)) {
    stack.push(parseFloat(t));
    continue;
  }
  const n = stack.splice(0);
  if (t === "m") {
    cur = { d: `M${n[0]} ${n[1]}`, pts: [[n[0], n[1]]] };
    subs.push(cur);
  }
  else if (t === "l" && cur) {
    cur.d += `L${n[0]} ${n[1]}`;
    cur.pts.push([n[0], n[1]]);
  } else if (t === "c" && cur) {
    cur.d += `C${n.join(" ")}`;
    for (let i = 0; i < 6; i += 2) cur.pts.push([n[i], n[i + 1]]);
  } else if (t === "h" && cur) cur.d += "Z";
}
// Staubpunkte (Scan-/Tap-Artefakte) verwerfen: Teilpfade unter 6pt Ausdehnung
for (const sp of subs) {
  const x = sp.pts.map((p) => p[0]), y = sp.pts.map((p) => p[1]);
  const ext = Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y));
  if (ext < 6) continue;
  d += sp.d;
  pts.push(...sp.pts);
}

const xs = pts.map((p) => p[0]);
const ys = pts.map((p) => p[1]);
const minX = Math.min(...xs), maxX = Math.max(...xs);
const minY = Math.min(...ys), maxY = Math.max(...ys);
const pad = 4;
const w = maxX - minX + pad * 2;
const h = maxY - minY + pad * 2;

// PDF-y zeigt nach oben -> spiegeln und in den Ursprung schieben
const out = d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) =>
  `${fmt(parseFloat(x) - minX + pad)} ${fmt(maxY - parseFloat(y) + pad)}`,
);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fmt(w)} ${fmt(h)}" fill="currentColor" fill-rule="nonzero"><path d="${out}"/></svg>\n`;
fs.writeFileSync(path.join(here, "../public/signature.svg"), svg);
fs.writeFileSync(path.join(here, "../src/signature.svg"), svg);
console.log("signature.svg", fmt(w), "x", fmt(h), "path bytes", out.length);
