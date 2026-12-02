// Exportiert alle Texte aus index.html als CSV (für Überarbeitung + manuelle Übersetzung).
// Aufruf:  node scripts/export-texts.mjs
// Ausgabe: export/website-texte.csv  (UTF-8 mit BOM, Trennzeichen ";")
import { chromium } from "playwright";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(resolve(root, "index.html"), "utf8");

const browser = await chromium.launch();
const page = await browser.newPage();
// ohne Netzwerk/Skripte: wir wollen das rohe Markup, nicht das animierte DOM
await page.route("**/*", (r) => r.abort());
await page.setContent(html, { waitUntil: "domcontentloaded" });

const rows = await page.evaluate(() => {
  const out = [];
  const clean = (s) => s.replace(/\s+/g, " ").trim();

  const isInline = (el) =>
    el.tagName === "EM" ||
    el.tagName === "BR" ||
    (el.tagName === "SPAN" && el.classList.contains("ph"));
  const hasBlockDesc = (el) =>
    [...el.querySelectorAll("*")].some((d) => !isInline(d) && d.tagName !== "SVG");

  const sectionOf = (el) => {
    const s = el.closest("header, section, footer, .topic");
    if (!s) return "";
    if (s.tagName === "HEADER") return "Header";
    if (s.tagName === "FOOTER") return "Footer";
    if (s.classList.contains("topic")) return "Leistungs-Dialog";
    return s.id || s.className.split(" ")[0];
  };

  const typeOf = (el) => {
    const c = el.className || "";
    if (/kicker/.test(c)) return "Kicker";
    if (/^H[1-3]$/.test(el.tagName)) return "Überschrift " + el.tagName;
    if (el.tagName === "BLOCKQUOTE") return "Zitat";
    if (el.tagName === "DT") return "Label";
    if (el.tagName === "DD") return "Fließtext";
    if (el.tagName === "A") return /btn/.test(c) ? "Button" : "Link";
    if (el.tagName === "P") return "Fließtext";
    if (/service-word|word-sans/.test(c)) return "Leistungs-Begriff";
    if (/tier-front/.test(c)) return "Leistung (Karte Vorderseite)";
    if (/tier-back/.test(c)) return "Leistung (Karte Rückseite)";
    if (/log-year/.test(c)) return "Jahr";
    if (/log-field/.test(c)) return "Branche";
    if (/tl-year/.test(c)) return "Jahr";
    if (/now-word/.test(c)) return "Großtext";
    if (/split-big/.test(c)) return "Großtext (Deko)";
    if (/label/.test(c)) return "Label";
    if (/now-name|now-role/.test(c)) return "Name/Rolle";
    if (/now-num/.test(c)) return "Nummerierung (Deko)";
    if (/role-word/.test(c)) return "Wechselwort (Deko)";
    if (/seam-[ab]/.test(c)) return "Wechselwort (Deko)";
    if (/sheet-face/.test(c)) return "Leistung (Karte Vorderseite)";
    if (el.tagName === "B") return "Label";
    if (/^ph$/.test(c) && el.tagName === "LI") return "Platzhalter (Partner-Logo)";
    if (/^ph$/.test(c)) return "Platzhalter";
    return el.tagName.toLowerCase() + (c ? "." + c.split(" ")[0] : "");
  };

  const add = (el, text, typ, extra = {}) => {
    text = clean(text);
    if (!text || /^[×x✕]$/i.test(text)) return;
    const ph = /\[(PLATZHALTER|Jahr)/i.test(text);
    out.push({
      sektion: sectionOf(el),
      typ,
      status: ph ? "Platzhalter" : "",
      text,
      hinweis: extra.hinweis || "",
    });
  };

  // --- Meta / Seitentitel
  add(document.head, document.title, "Seitentitel (SEO)", {});
  out[out.length - 1].sektion = "Meta";
  out[out.length - 1].hinweis = "Browser-Tab / Google-Titel";

  const walk = (el) => {
    if (["SCRIPT", "STYLE", "SVG", "CANVAS", "HEAD"].includes(el.tagName)) return;
    if (el.tagName === "SVG" || el.closest("svg")) return;

    // Attribute (Alt-Texte, ARIA-Labels)
    if (el.tagName === "IMG" && el.getAttribute("alt"))
      add(el, el.getAttribute("alt"), "Bild-Alt-Text");
    if (el.hasAttribute("aria-label") && el.tagName !== "H2")
      add(el, el.getAttribute("aria-label"), "ARIA-Label (Screenreader)");
    if (el.tagName === "A" && /^mailto:/.test(el.getAttribute("href") || "")) {
      const subj = new URLSearchParams(el.getAttribute("href").split("?")[1] || "").get("subject");
      if (subj) add(el, subj, "E-Mail-Betreff", { hinweis: "Button: " + clean(el.textContent) });
    }

    const kids = [...el.children];
    const lineKids = kids.filter((k) => k.classList.contains("line"));
    const isLineParent = lineKids.length && lineKids.length === kids.length;

    // SDG-Zeilen: Nummer + Text zusammenführen
    if (el.tagName === "LI" && el.closest(".sdgs")) {
      const n = el.querySelector("b")?.textContent;
      add(el, el.querySelector("span").textContent, "SDG-Titel", { hinweis: "SDG " + n });
      return;
    }

    if (isLineParent) {
      const text = lineKids.map((l) => l.innerHTML.trim()).join(" | ");
      add(el, norm(text), typeOf(el), { hinweis: 'Zeilenumbrüche im Layout mit " | " markiert' });
      return;
    }

    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (kids.length === 0 || !hasBlockDesc(el)) {
      if (own || el.textContent.trim()) {
        // Inline-Auszeichnung <em> bleibt erhalten, Rest wird zu Text
        const h = el.innerHTML.replace(/<span class="ph">([\s\S]*?)<\/span>/g, "$1");
        add(el, norm(h), typeOf(el), {
          hinweis: /<em>/.test(h) ? "<em>…</em> = kursiv/orange hervorgehobenes Wort" : "",
        });
      }
      return;
    }
    kids.forEach(walk);
  };

  // innerHTML -> Text, nur <em> behalten
  function norm(h) {
    return h
      .replace(/<(?!\/?em\b)[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&times;/g, "×");
  }

  // aria-label auf H2 ("Warum jetzt?") separat
  document.querySelectorAll("h2[aria-label]").forEach(() => {});
  walk(document.body);
  return out;
});

await browser.close();

// ID pro Sektion fortlaufend vergeben
const counters = {};
const header = [
  "ID",
  "Sektion",
  "Typ",
  "Status",
  "Deutsch (Original)",
  "Deutsch (überarbeitet)",
  "Englisch",
  "Hinweis",
];
const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const lines = [header.map(esc).join(";")];
const names = {
  Meta: "Meta",
  Header: "Header / Navigation",
  stage: "Hero + Leistungen (Klick-Dialoge)",
  problem: "Das Problem",
  "warum-jetzt": "Warum jetzt?",
  flipchart: "Warum / Wie (Flipchart)",
  rolle: "Meine Rolle",
  fit: "Für wen (Leistungskarten)",
  proof: "Proof (Projektlog)",
  ueber: "Über Felix (inkl. Lebenslauf und Partner)",
  kontakt: "Kontakt",
  Footer: "Footer",
  "Leistungs-Dialog": "Leistungs-Dialog (UI-Texte)",
};
for (const r of rows) {
  counters[r.sektion] = (counters[r.sektion] || 0) + 1;
  const id = `${r.sektion || "x"}-${String(counters[r.sektion]).padStart(2, "0")}`;
  lines.push(
    [id, names[r.sektion] || r.sektion, r.typ, r.status, r.text, "", "", r.hinweis]
      .map(esc)
      .join(";"),
  );
}

// Dateiname mit Datum, damit ältere Exporte erhalten bleiben
const stamp = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD
mkdirSync(resolve(root, "export"), { recursive: true });
const file = resolve(root, `export/website-texte_${stamp}.csv`);
writeFileSync(file, "\uFEFF" + lines.join("\r\n") + "\r\n", "utf8");
console.log(`${rows.length} Textzeilen -> ${file}`);
