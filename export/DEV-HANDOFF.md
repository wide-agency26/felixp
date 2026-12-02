# Felix Website v2 — Dev Handoff

Stand: Feedback-Runde 3 (Dezember 2026)

## Start

```bash
npm ci
npm run dev
```

Vite läuft standardmäßig auf Port **5173** (oder nächsten freien Port).

```bash
npm run build
npm run preview
```

## Vor Go-Live

1. **`src/main.js`** — `CONTACT_EMAIL` setzen (Kontakt-Modal nutzt `mailto:`).
2. **E-Mail / Telefon** in `index.html` — Platzhalter `[wird separat geliefert]` ersetzen.
3. Optional: Proof-Jahresfotos in `public/img/proof-2016.jpg`, `proof-2018.jpg`, `proof-2022.jpg`.

## Texte / Übersetzung

- Aktuelle Export-CSV: `export/website-texte_2026-12-01.csv`
- Neu exportieren: `node scripts/export-texts.mjs` (Dev-Server muss laufen; Playwright lokal installiert)

## QA-Screenshots (optional)

```bash
env -u PLAYWRIGHT_BROWSERS_PATH node shots-r3.mjs
```

Ausgabe in `shots/r3-*.png` (nicht im Zip — bei Bedarf lokal erzeugen).

## Stack

Vite, GSAP + ScrollTrigger, Lenis. Keine Framework-Laufzeit.