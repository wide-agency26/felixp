import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));

await page.goto("http://127.0.0.1:5182/", { waitUntil: "networkidle" });
await page.waitForTimeout(3500);
const shot = (n, opts = {}) => page.screenshot({ path: `shots/r3-${n}.png`, ...opts });
await shot("hero");

const to = async (y, wait = 1600) => {
  await page.evaluate((v) => window.scrollTo(0, v), Math.round(y));
  await page.waitForTimeout(wait);
};
const top = (sel) => page.evaluate((q) => document.querySelector(q).getBoundingClientRect().top + window.scrollY, sel);

const pinLen = await page.evaluate(() => window.innerHeight * 2.6);
// Pille: erst runter (versteckt), dann ein Stück hoch (sichtbar)
await to(pinLen * 0.97);
await shot("turq");
await page.hover(".service:nth-child(2) .service-word");
await page.waitForTimeout(800);
await shot("turq-hover");
await page.click(".service:nth-child(2) .service-word");
await page.waitForTimeout(2200);
await shot("carousel");
await page.click(".topic-nav--next");
await page.waitForTimeout(1300);
await shot("carousel-next");
await page.click(".topic-cta");
await page.waitForTimeout(1300);
await shot("contact-modal");
await page.keyboard.press("Escape");
await page.waitForTimeout(900);
await page.keyboard.press("Escape");
await page.waitForTimeout(1600);

// Nav-Pille
await to((await top("#problem")) + 200, 1200);
await page.evaluate(() => window.scrollBy(0, -60));
await page.waitForTimeout(1200);
await shot("nav-pill");

const ridgeTop = await top("#problem");
const ridgeH = await page.evaluate(() => document.querySelector("#problem").offsetHeight);
for (const f of [0.55, 0.8, 1]) {
  await to(ridgeTop + ridgeH * f - 900 + 120);
  await shot(`ridge-${f}`);
}
await to(ridgeTop + ridgeH - 900 + 330, 1800);
await shot("ridge-end");

const nowTop = await top("#warum-jetzt");
for (const f of [1.3, 2.0, 2.8, 3.5, 3.9]) {
  await to(nowTop + 900 * f, 2000);
  await shot(`now-${f}`);
}
const splitTop = await top("#flipchart");
for (const f of [0.05, 1.7]) {
  await to(splitTop + 900 * f, 1800);
  await shot(`split-${f}`);
}
const roleTop = await top("#rolle");
for (const f of [0.1, 0.3, 0.5]) {
  await to(roleTop + 900 * f, 1800);
  await shot(`role-${f}`);
}
await to((await top("#fit")) + 250, 2500);
await shot("fit");
await page.hover(".sheet:nth-child(2)");
await page.waitForTimeout(1000);
await shot("fit-hover");
await to((await top("#fit")) + 800, 1500);
await shot("also");

const proofTop = await top("#proof");
for (const f of [0.05, 0.5, 1.2, 2.2]) {
  await to(proofTop + 900 * f, 1800);
  await shot(`proof-${f}`);
}
await page.click(".proof-end .btn").catch(() => {});
await page.waitForTimeout(1200);
await shot("proof-modal");
await page.keyboard.press("Escape");
await page.waitForTimeout(900);

await to((await top("#ueber")) + 300, 1800);
await shot("about");
await to((await top("#kontakt")) + 100, 2200);
await shot("contact");
await to(99999, 2500);
await shot("footer");

console.log(errors.length ? "ISSUES:\n" + errors.join("\n") : "no console errors");
await browser.close();
