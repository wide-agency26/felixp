import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import signatureSvg from "./signature.svg?raw";

gsap.registerPlugin(ScrollTrigger);

/* Pins und Blur-Choreografie nur, wenn Platz und Bewegung erlaubt sind;
   sonst stehen die Sektionen statisch untereinander. */
const staticMotion = !window.matchMedia(
  "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
).matches;
document.body.classList.toggle("static-motion", staticMotion);
if (staticMotion) document.querySelector(".now-sign")?.removeAttribute("data-signature-manual");

/* Blur Text (nach React Bits, ohne React): Wörter einzeln, 10px -> 5px -> 0 */
const splitWords = (el) => {
  const out = [];
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.append(document.createTextNode(" "));
            return;
          }
          const w = document.createElement("span");
          w.className = "tw";
          w.textContent = part;
          frag.append(w);
          out.push(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  walk(el);
  return out;
};
const blurIn = (tl, words, at, dur = 0.8) => {
  const step = (dur * 0.55) / Math.max(1, words.length);
  tl.fromTo(
    words,
    { autoAlpha: 0, filter: "blur(10px)", y: 18 },
    { autoAlpha: 0.55, filter: "blur(5px)", y: -2, duration: dur * 0.45, stagger: step, ease: "none" },
    at,
  ).to(
    words,
    { autoAlpha: 1, filter: "blur(0px)", y: 0, duration: dur * 0.45, stagger: step, ease: "none" },
    at + dur * 0.45,
  );
};
const blurOut = (tl, targets, at, dur = 0.5) =>
  tl.to(targets, { autoAlpha: 0, filter: "blur(12px)", y: -22, duration: dur, stagger: 0.01, ease: "none" }, at);
const siteHeader = document.querySelector(".site-header");
const dialogHide = (on) => siteHeader.classList.toggle("nav-dialog", on);

/* ---------- smooth scroll ---------- */
const lenis = new Lenis({
  duration: 1.15,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
});

lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

/* ---------- Unterschrift: Vektor aus Unterschrift.pdf ---------- */
document
  .querySelectorAll("[data-signature]")
  .forEach((el) => (el.innerHTML = signatureSvg));
gsap.set("[data-signature]", { clipPath: "inset(-4% 100% -4% 0)", filter: "blur(6px)" });
const writeSignature = (el, delay = 0) =>
  gsap.to(el, {
    clipPath: "inset(-4% 0% -4% 0)",
    filter: "blur(0px)",
    duration: 1.9,
    delay,
    ease: "power2.inOut",
  });

/* ---------- 1. intro (screen 2) ---------- */
gsap.set(".services", { autoAlpha: 0 });
gsap.set(".service", { yPercent: 40, autoAlpha: 0, filter: "blur(25px)" });

const intro = gsap.timeline({ defaults: { ease: "power3.out", duration: 1.1 } });

intro
  .from(".hero", { autoAlpha: 0, duration: 1.4 }, 0)
  .from(".hero-img", { scale: 1.1, duration: 1.8 }, 0)
  .from(
    ".headline .line",
    { yPercent: 110, autoAlpha: 0, filter: "blur(14px)", stagger: 0.1 },
    0.15,
  )
  .from(".lede", { y: 20, autoAlpha: 0, filter: "blur(8px)" }, 0.45)
  .from([".rule-h", ".rule-v"], { scaleX: 0, scaleY: 0, duration: 0.9 }, 0.2)
  .from(
    // the mark, not .logo — .logo's transform belongs to the scroll offset
    [".logo-mark", ".nav a"],
    {
      y: -16,
      autoAlpha: 0,
      filter: "blur(6px)",
      stagger: 0.06,
      duration: 0.9,
      clearProps: "opacity,visibility,filter,transform",
    },
    0.3,
  )
  .add(() => writeSignature(".hero-sign"), 1.1);

/* ---------- 2 + 3. pinned scroll (screens 3 -> 5) ---------- */
const stage = document.querySelector(".stage");

const scroll = gsap.timeline({
  scrollTrigger: {
    trigger: stage,
    start: "top top",
    end: "+=260%",
    pin: ".stage-inner",
    scrub: 0.8,
    invalidateOnRefresh: true,
    // logo goes dark while the turquoise field is behind the header.
    // Class-driven, so leaving the pin hands the logo back to the sections below.
    onUpdate: (self) => siteHeader.classList.toggle("on-screen", self.progress > 0.55),
    onLeave: () => siteHeader.classList.remove("on-screen"),
  },
});

// screen 3 — the band grows to fullbleed, the intro copy leaves upward.
// Driving --hero-h (not .hero height) keeps the vertical rule glued to the
// top edge of the photo, since the rule derives its height from the same var.
const stageInner = document.querySelector(".stage-inner");
const cssPx = (name, fallback) => {
  const n = parseFloat(getComputedStyle(stageInner).getPropertyValue(name));
  return Number.isFinite(n) ? n : fallback;
};
/* Same floor as --intro-min in CSS: the photo starts at 560 only when the
   headline still has its band. On a short window it starts shorter. */
const heroStart = () => {
  const band = stageInner.clientHeight || window.innerHeight;
  return Math.min(
    cssPx("--hero-max", 560),
    Math.max(cssPx("--hero-min", 220), band - 96 - cssPx("--intro-min", 340)),
  );
};
const heroState = { h: heroStart() };
const applyHero = () =>
  stageInner.style.setProperty("--hero-h", `${heroState.h}px`);
applyHero();

scroll
  .fromTo(
    heroState,
    { h: heroStart },
    {
      h: () => window.innerHeight,
      ease: "power2.inOut",
      duration: 1,
      onUpdate: applyHero,
    },
    0,
  )
  // starts with the photo (position 0) but travels further and for longer,
  // so it is still easing out of the corner after the image has arrived
  .fromTo(
    ".logo",
    { x: 0, y: 0, borderRadius: 0 },
    {
      // 15% of the mark's own 96px, as specified
      x: 14,
      y: 14,
      borderRadius: 5,
      ease: "power1.inOut",
      duration: 1.9,
    },
    0,
  )
  // the frame grows upward while the picture inside is pushed up with it
  .fromTo(
    ".hero-img",
    { objectPosition: "50% 100%", yPercent: 6 },
    {
      objectPosition: "50% 50%",
      yPercent: 0,
      ease: "power2.inOut",
      duration: 1,
    },
    0,
  )
  .to(
    ".headline .line",
    {
      yPercent: -130,
      autoAlpha: 0,
      filter: "blur(10px)",
      stagger: 0.05,
      ease: "power2.in",
      duration: 0.7,
    },
    0.05,
  )
  .to(
    [".lede", ".rule-h", ".rule-v"],
    { autoAlpha: 0, ease: "power2.in", duration: 0.5 },
    0.05,
  )

  // die Unterschrift wächst und löst sich in das Bild auf
  .to(
    ".hero-sign",
    { scale: 1.45, x: -20, autoAlpha: 0, filter: "blur(14px)", ease: "power2.in", duration: 0.8 },
    0,
  )

  // screens 4 + 5 — blur, the #5CF4EA screen pass, then the words resolve
  .to(".hero-img", { scale: 1.08, duration: 0.7 }, 0.9)
  .to(".hero-tint", { opacity: 1, duration: 0.7 }, 0.9)
  .set(".services", { autoAlpha: 1 }, 0.9)
  .to(
    ".service",
    {
      yPercent: 0,
      autoAlpha: 1,
      filter: "blur(0px)",
      stagger: 0.18,
      ease: "power2.out",
      duration: 0.6,
    },
    1.05,
  );

/* ---------- Fenster nach außen: Karussell der Leistungen ---------- */
const topic = document.querySelector(".topic");
const topicTrack = topic.querySelector(".topic-track");
const topicCount = topic.querySelector(".topic-count");
const outside = document.querySelector(".outside");
const heroSolid = document.querySelector(".hero-solid");
let lastFocused = null;
let topicOpen = false;
let currentTopic = 0;

const topicItems = [...document.querySelectorAll(".service")].map((li) => ({
  li,
  name: li.querySelector(".word-sans").textContent.trim(),
  html: li.querySelector(".service-copy").innerHTML,
}));
const N = topicItems.length;
const cards = topicItems.map((it, i) => {
  const card = document.createElement("article");
  card.className = "topic-card";
  // Lenis is stopped while the dialog is open and otherwise cancels the wheel.
  card.setAttribute("data-lenis-prevent", "");
  card.innerHTML = `<h3 class="topic-title">${it.name}</h3>${it.html}`;
  card.addEventListener("click", () => {
    if (card.classList.contains("is-side")) goTo(i);
  });
  topicTrack.append(card);
  return card;
});
const offsetOf = (i) => {
  let d = (i - currentTopic) % N;
  if (d > N / 2) d -= N;
  if (d < -N / 2) d += N;
  return d;
};
const cardStep = () => Math.min(760, window.innerWidth * 0.62) * 0.94;
// die aktive Karte steht in der Mitte, die Nachbarn sind links und rechts angeschnitten
const placeCards = (animate) => {
  cards.forEach((card, i) => {
    const d = offsetOf(i);
    const vars = {
      x: d * cardStep(),
      scale: d ? 0.84 : 1,
      autoAlpha: d ? 0.5 : 1,
      filter: d ? "blur(3px)" : "blur(0px)",
      zIndex: d ? 1 : 3,
    };
    card.classList.toggle("is-side", d !== 0);
    card.setAttribute("aria-hidden", String(d !== 0));
    if (!animate) gsap.set(card, vars);
    else {
      // wer die Seite wechselt, springt unsichtbar hinüber
      if (card._d !== undefined && Math.abs(d - card._d) > 1)
        gsap.set(card, { x: d * cardStep() * 1.35, autoAlpha: 0 });
      gsap.to(card, { ...vars, duration: 0.85, ease: "power3.out", overwrite: true });
    }
    if (d === 0) card.scrollTop = 0;
    card._d = d;
  });
  topicCount.textContent = `${currentTopic + 1} / ${N}`;
};
const goTo = (i) => {
  const next = ((i % N) + N) % N;
  if (next === currentTopic) return;
  currentTopic = next;
  placeCards(true);
};
topic.querySelector(".topic-nav--prev").addEventListener("click", () => goTo(currentTopic - 1));
topic.querySelector(".topic-nav--next").addEventListener("click", () => goTo(currentTopic + 1));
// Wischen
{
  let sx = null;
  const stageEl = topic.querySelector(".topic-stage");
  stageEl.addEventListener("pointerdown", (e) => (sx = e.clientX));
  stageEl.addEventListener("pointerup", (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    sx = null;
    if (Math.abs(dx) > 60) goTo(currentTopic + (dx < 0 ? 1 : -1));
  });
}

const openTopic = (li) => {
  if (topicOpen) return;
  topicOpen = true;
  currentTopic = topicItems.findIndex((it) => it.li === li);
  cards.forEach((c) => (c._d = undefined));
  placeCards(false);

  lastFocused = li.querySelector(".service-word");
  topic.hidden = false;
  // the section is pinned and scrubbed: freeze it while the window is open
  lenis.stop();
  dialogHide(true);

  gsap
    .timeline()
    // small zoom out: the field we were standing in becomes the view from outside
    .to(stageInner, { scale: 0.86, borderRadius: 28, duration: 1.1, ease: "power3.inOut" }, 0)
    .to(heroSolid, { opacity: 1, duration: 0.9, ease: "power2.out" }, 0.1)
    .fromTo(outside, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, ease: "power2.out" }, 0.1)
    .to(topic, { opacity: 1, duration: 0.5, ease: "power2.out" }, 0.3)
    .to(".services", { autoAlpha: 0, duration: 0.5, ease: "power2.out" }, 0)
    .from(
      cards,
      { y: 60, scale: 0.9, autoAlpha: 0, filter: "blur(16px)", duration: 1, stagger: 0.08, ease: "power3.out" },
      0.45,
    )
    .from(
      ".topic-kicker, .topic-foot, .topic-nav, .topic-close",
      { y: 14, autoAlpha: 0, duration: 0.7, stagger: 0.05, ease: "power2.out" },
      0.8,
    );

  topic.querySelector(".topic-close").focus();
};

const closeTopic = () => {
  if (!topicOpen) return;
  topicOpen = false;
  gsap
    .timeline({
      onComplete: () => {
        topic.hidden = true;
        gsap.set(stageInner, { clearProps: "scale,borderRadius" });
        gsap.set([outside, heroSolid], { clearProps: "all" });
        gsap.set(".topic-kicker, .topic-foot, .topic-nav, .topic-close", { clearProps: "all" });
        lenis.start();
        dialogHide(false);
        lastFocused?.focus();
      },
    })
    .to(cards, { scale: 0.94, autoAlpha: 0, filter: "blur(14px)", duration: 0.45, ease: "power2.in" }, 0)
    .to(topic, { opacity: 0, duration: 0.5, ease: "power2.in" }, 0.1)
    .to(heroSolid, { opacity: 0, duration: 0.8, ease: "power2.inOut" }, 0.3)
    .to(".services", { autoAlpha: 1, duration: 0.8, ease: "power2.inOut" }, 0.3)
    .to(outside, { autoAlpha: 0, duration: 0.8, ease: "power2.inOut" }, 0.3)
    .to(stageInner, { scale: 1, borderRadius: 0, duration: 0.9, ease: "power3.inOut" }, 0.15);
};

document.querySelectorAll(".service").forEach((li) => {
  const word = li.querySelector(".service-word");
  word.addEventListener("click", () => openTopic(li));
  word.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openTopic(li);
    }
  });
});

topic.querySelector(".topic-close").addEventListener("click", closeTopic);
// click outside the cards
topic.addEventListener("click", (e) => {
  if (e.target === topic || e.target === topicTrack || e.target.classList.contains("topic-stage")) closeTopic();
});

// Fokus bleibt im Fenster
const trapFocus = (root) =>
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const f = [...root.querySelectorAll("button, a[href], input, textarea")].filter(
      (x) => x.offsetParent !== null && !x.closest("[aria-hidden='true']"),
    );
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
trapFocus(topic);

/* ---------- Kontaktfenster: Projektbeispiel, Gespräch, Leistung ---------- */
const cm = document.querySelector(".cmodal");
const cmCard = cm.querySelector(".cmodal-card");
const cmTitle = cm.querySelector(".cmodal-title");
const cmForm = cm.querySelector(".cmodal-form");
// PLATZHALTER: Empfängeradresse folgt (kontakt-09). Leer = Mailprogramm ohne Empfänger.
const CONTACT_EMAIL = "";
let cmOpen = false;
let cmSubject = "";
let cmFocus = null;

const openContact = (title, subject) => {
  if (cmOpen) return;
  cmOpen = true;
  cmSubject = subject;
  cmTitle.textContent = title;
  cmFocus = document.activeElement;
  if (!topicOpen) lenis.stop();
  dialogHide(true);
  cm.hidden = false;
  gsap
    .timeline()
    .to(cm, { opacity: 1, duration: 0.45, ease: "power2.out" }, 0)
    .fromTo(
      cmCard,
      { scale: 0.93, y: 34, autoAlpha: 0, filter: "blur(16px)" },
      { scale: 1, y: 0, autoAlpha: 1, filter: "blur(0px)", duration: 0.8, ease: "power3.out" },
      0.1,
    );
  setTimeout(() => cmForm.querySelector("input")?.focus(), 450);
};
const closeContact = () => {
  if (!cmOpen) return;
  cmOpen = false;
  gsap
    .timeline({
      onComplete: () => {
        cm.hidden = true;
        gsap.set([cm, cmCard], { clearProps: "all" });
        if (!topicOpen) {
          lenis.start();
          dialogHide(false);
        }
        cmFocus?.focus?.();
      },
    })
    .to(cmCard, { scale: 0.95, autoAlpha: 0, filter: "blur(12px)", duration: 0.4, ease: "power2.in" }, 0)
    .to(cm, { opacity: 0, duration: 0.45, ease: "power2.in" }, 0.05);
};
document.querySelectorAll("[data-contact]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (a.classList.contains("topic-cta"))
      openContact("Darüber sprechen", `Gespräch zu: ${topicItems[currentTopic].name}`);
    else openContact(a.dataset.contact, a.dataset.contact);
  }),
);
cm.querySelector(".cmodal-close").addEventListener("click", closeContact);
cm.addEventListener("click", (e) => {
  if (e.target === cm) closeContact();
});
cmForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(cmForm);
  const body = [
    `Name: ${f.get("name") || ""}`,
    `Unternehmen: ${f.get("company") || ""}`,
    `E-Mail: ${f.get("email") || ""}`,
    "",
    f.get("message") || "",
  ].join("\n");
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(cmSubject)}&body=${encodeURIComponent(body)}`;
  cmForm.reset();
  closeContact();
});
trapFocus(cm);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (cmOpen) closeContact();
    else closeTopic();
  }
  if (topicOpen && !cmOpen && (e.key === "ArrowRight" || e.key === "ArrowLeft"))
    goTo(currentTopic + (e.key === "ArrowRight" ? 1 : -1));
});

/* ---------- Über Felix + Werdegang: die Linie zeichnet die Stationen ---------- */
gsap.from(
  ".about-kicker, .about-headline .line, .about-lede, .about-copy > .lede-link",
  {
    scrollTrigger: { trigger: ".about", start: "top 72%" },
    y: 28,
    autoAlpha: 0,
    filter: "blur(12px)",
    stagger: 0.12,
    duration: 1,
    ease: "power3.out",
  },
);

const timelineEl = document.querySelector(".timeline");
if (timelineEl) {
  timelineEl.classList.add("js-tl");
  const tlLine = timelineEl.querySelector(".tl-line");
  gsap.set(tlLine, { scaleY: 0 });
  gsap.to(tlLine, {
    scaleY: 1,
    ease: "none",
    scrollTrigger: { trigger: timelineEl, start: "top 70%", end: "bottom 62%", scrub: 0.6 },
  });
  timelineEl.querySelectorAll(".tl-row").forEach((row) =>
    ScrollTrigger.create({
      trigger: row,
      start: "top 68%",
      end: "max",
      toggleClass: { targets: row, className: "is-on" },
    }),
  );
}

/* ---------- generische Reveals für alle neuen Sektionen ---------- */
gsap.utils.toArray("[data-reveal]").forEach((el) => {
  const items = el.hasAttribute("data-stagger") ? [...el.children] : el;
  gsap.from(items, {
    scrollTrigger: { trigger: el, start: "top 86%", once: true },
    y: 28,
    autoAlpha: 0,
    filter: "blur(12px)",
    stagger: 0.12,
    duration: 1,
    ease: "power3.out",
  });
});

// die übrigen Unterschriften werden beim Erscheinen geschrieben
gsap.utils.toArray("[data-signature]:not(.hero-sign):not([data-signature-manual])").forEach((el) =>
  ScrollTrigger.create({
    trigger: el,
    start: "top 88%",
    once: true,
    onEnter: () => writeSignature(el, 0.2),
  }),
);

/* ---------- 1.2: Bergkette wird zur Linie, die die Sektion abschließt ---------- */
const ridgeSvg = document.querySelector(".ridge");
if (ridgeSvg) {
  const NS = "http://www.w3.org/2000/svg";
  const H = 340;
  // back to front: lighter, wider hatching behind, dense dark hatching in front
  const layers = [
    { hatch: "hatch-3", amp: 1, seed: 4.1 },
    { hatch: "hatch-2", amp: 0.8, seed: 2.3 },
    { hatch: "hatch-accent", amp: 0.6, seed: 7.7 },
    { hatch: "hatch-0", amp: 0.42, seed: 1.2 },
  ].map((l, i, all) => {
    const fill = document.createElementNS(NS, "path");
    fill.setAttribute("fill", `url(#${l.hatch})`);
    const line = document.createElementNS(NS, "path");
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", i === all.length - 1 ? "#f55e02" : "#1a1916");
    line.setAttribute("stroke-width", i === all.length - 1 ? "1.5" : "1");
    line.setAttribute("stroke-linejoin", "round");
    ridgeSvg.querySelector(".ridge-layers").append(fill, line);
    return { ...l, fill, line, back: all.length - 1 - i };
  });

  // ridged, deterministic noise -> peaky silhouettes (no Math.random)
  const ridgeAt = (x, seed) => {
    let v = 0, a = 1, f = 1, n = 0;
    for (let o = 0; o < 4; o++) {
      v += a * (1 - Math.abs(Math.sin(x * 0.0042 * f + seed * (o + 1.3))));
      n += a;
      a *= 0.5;
      f *= 2.15;
    }
    return Math.min(1, Math.pow(v / n, 1.25) * 1.35);
  };

  const ridge = { calm: 0 };
  const drawRidge = () => {
    const w = ridgeSvg.clientWidth || window.innerWidth;
    ridgeSvg.setAttribute("viewBox", `0 0 ${w} ${H}`);
    const k = 1 - ridge.calm;
    const base = H - 0.75;
    for (const l of layers) {
      const amp = (H - 20) * l.amp * k;
      let top = "";
      for (let x = 0; x <= w + 8; x += 8) {
        const y = base - amp * ridgeAt(x, l.seed);
        top += `${x ? "L" : "M"}${Math.min(x, w)} ${y.toFixed(1)}`;
      }
      l.line.setAttribute("d", top);
      l.fill.setAttribute("d", `${top}L${w} ${H}L0 ${H}Z`);
      // Schraffur und Linien blenden mit der Beruhigung vollständig aus: kein Streifen bleibt
      l.fill.setAttribute("opacity", (0.95 * k * (1 - l.back * 0.12)).toFixed(3));
      l.line.setAttribute("opacity", (l.back ? 0.7 * k : k).toFixed(3));
    }
  };
  drawRidge();
  gsap.to(ridge, {
    calm: 1,
    // stays a mountain range for most of the way, then settles into the line
    ease: "power2.in",
    onUpdate: drawRidge,
    scrollTrigger: {
      trigger: ridgeSvg,
      start: "top bottom",
      end: "bottom 50%",
      scrub: 0.7,
    },
  });
  window.addEventListener("resize", drawRidge);
}

// the quote is readable from the start, but only opens up along the way
const journeyQuote = document.querySelector(".st-quote--journey");
if (journeyQuote) {
  gsap
    .timeline({
      scrollTrigger: {
        trigger: journeyQuote,
        start: "top 100%",
        end: "center 54%",
        scrub: 0.6,
      },
    })
    .fromTo(
      journeyQuote,
      { y: 90, scale: 0.92, filter: "blur(6px)", opacity: 0.6 },
      { y: 0, scale: 1, filter: "blur(0px)", opacity: 1, ease: "none" },
      0,
    )
    ;
  // Farbe per Klasse und CSS-Übergang: endet immer sauber orange
  ScrollTrigger.create({
    trigger: journeyQuote,
    start: "top 78%",
    end: "max",
    toggleClass: { targets: journeyQuote, className: "is-lit" },
  });
}

/* ---------- 1.3 Warum jetzt: Foto verschwimmt, die Logik wird scharf ---------- */
// Noise (nach React Bits): deterministisches Papierkorn, kein Math.random
const buildGrain = (el) => {
  const size = 192;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  const d = x.createImageData(size, size);
  let seed = 1234567;
  for (let i = 0; i < size * size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const v = 90 + Math.floor((seed / 4294967296) * 140);
    d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v;
    d.data[i * 4 + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  el.style.backgroundImage = `url(${c.toDataURL()})`;
  el.style.backgroundSize = `${size}px`;
};
// Gradual Blur (nach React Bits): gestapelte backdrop-filter-Ebenen mit Masken
const buildGradualBlur = (el) => {
  const dir = el.classList.contains("gblur--top") ? "to bottom" : "to top";
  const N = 6;
  for (let i = 0; i < N; i++) {
    const reach = (100 * (N - i)) / N;
    const span = document.createElement("span");
    const mask = `linear-gradient(${dir}, #000 0%, #000 ${Math.max(0, reach - 22)}%, transparent ${reach}%)`;
    const blur = `blur(${(0.6 * 1.9 ** i).toFixed(2)}px)`;
    span.style.cssText = `backdrop-filter:${blur};-webkit-backdrop-filter:${blur};mask-image:${mask};-webkit-mask-image:${mask};`;
    el.append(span);
  }
};

const nowSec = document.querySelector(".now");
if (nowSec) {
  buildGrain(nowSec.querySelector(".now-grain"));
  nowSec.querySelectorAll(".gblur").forEach(buildGradualBlur);

  if (!staticMotion) {
    const imgA = nowSec.querySelector(".now-img--a");
    const imgB = nowSec.querySelector(".now-img--b");
    const rows = [...nowSec.querySelectorAll(".now-reason")];
    const rowP = rows.map((r) => r.querySelector("p"));
    const rowWords = rowP.map((p) => splitWords(p));
    const whyWords = splitWords(nowSec.querySelector(".now-why"));
    const conclusion = splitWords(nowSec.querySelector(".now-conclusion"));
    const question = splitWords(nowSec.querySelector(".now-question"));
    const nameWords = splitWords(nowSec.querySelector(".now-name"));
    const roleWords = splitWords(nowSec.querySelector(".now-role"));

    gsap.set(rows, { autoAlpha: 0 });
    gsap.set(imgA, { scale: 1.12, filter: "blur(28px)" });
    gsap.set(imgB, { autoAlpha: 0, scale: 1.08, filter: "blur(24px)" });
    gsap.set([conclusion, question, nameWords, roleWords, whyWords], { autoAlpha: 0 });
    gsap.set(".now-sign", { clipPath: "inset(-4% 100% -4% 0)", filter: "blur(6px)" });

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: nowSec,
        start: "top top",
        end: "+=430%",
        pin: ".now-inner",
        scrub: 1,
      },
    });

    // die Landschaft zieht scharf, "Warum jetzt?" streut und verschwimmt
    tl.to(imgA, { filter: "blur(12px)", scale: 1.06, duration: 1.2 }, 0)
      .to(".now-fade-top", { autoAlpha: 0, duration: 0.6 }, 0)
      .to(
        ".now-word",
        {
          letterSpacing: "0.12em",
          scale: 1.12,
          filter: "blur(22px)",
          autoAlpha: 0,
          stagger: 0.15,
          duration: 1,
          ease: "power1.in",
        },
        0.8,
      )
      .to(imgA, { filter: "blur(0px)", scale: 1, duration: 3 }, 1.2);

    // drei Gründe, einer nach dem anderen; der vorherige tritt zurück
    rows.forEach((row, i) => {
      const at = 1.5 + i;
      tl.fromTo(row, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, at);
      blurIn(tl, rowWords[i], at, 0.8);
      // der vorherige Grund tritt zurück, bleibt aber gut lesbar; die Nummern bleiben voll orange
      if (i) tl.to(rowP[i - 1], { autoAlpha: 0.8, duration: 0.5 }, at);
    });
    // 01–03 gehen ganz, bevor die Folgerung an dieselbe Stelle kommt
    tl.to(
      rows,
      { autoAlpha: 0, filter: "blur(14px)", y: -20, duration: 0.5, stagger: 0.04, ease: "power1.in" },
      4.85,
    );

    // Folgerung, dann die Frage an dieselbe Stelle
    blurIn(tl, conclusion, 5.5, 0.9);
    blurOut(tl, conclusion, 6.7);
    blurIn(tl, question, 6.9, 1);

    // Landschaft löst sich, Felix tritt aus dem Unscharfen
    blurOut(tl, question, 8.4);
    tl.to(imgA, { autoAlpha: 0, filter: "blur(20px)", duration: 1.2 }, 8.3)
      .to(imgB, { autoAlpha: 1, filter: "blur(0px)", scale: 1, duration: 1.2 }, 8.3)
      .to(".now-shade", { opacity: 0.9, duration: 0.8 }, 8.5);
    blurIn(tl, nameWords, 9.2, 0.9);
    blurIn(tl, roleWords, 9.8, 0.8);
    tl.to(".now-sign", { clipPath: "inset(-4% 0% -4% 0)", filter: "blur(0px)", duration: 0.9 }, 10.2);
    // Brücke zur nächsten Sektion
    blurIn(tl, whyWords, 11.1, 0.9);
    tl.to({}, { duration: 0.8 }, 12.3);
  }
}

/* ---------- Warum | Wie: Split-Screen, die Naht trägt das Label von Warum zu Wie ---------- */
const splitSec = document.querySelector(".split");
if (splitSec && !staticMotion) {
  gsap
    .timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: splitSec,
        start: "top top",
        end: "+=190%",
        pin: ".split-inner",
        scrub: 0.9,
      },
    })
    .fromTo(".split-seam", { "--seam": 0 }, { "--seam": 1, duration: 0.35 }, 0)
    .fromTo(".split-col--left", { yPercent: 0 }, { yPercent: -50, duration: 1 }, 0.2)
    .fromTo(".split-col--right", { yPercent: -50 }, { yPercent: 0, duration: 1 }, 0.2)
    .fromTo(".seam-label", { top: "14vh" }, { top: "86vh", duration: 1 }, 0.2)
    .to(".seam-a", { opacity: 0, duration: 0.18 }, 0.55)
    .to(".seam-b", { opacity: 1, duration: 0.18 }, 0.65)
    .fromTo(".split-panel--photo img", { scale: 1.18 }, { scale: 1, duration: 1.4 }, 0)
    .to(
      ".split-col--left .split-panel--text > :not(.split-big)",
      { autoAlpha: 0, filter: "blur(12px)", y: -30, stagger: 0.05, duration: 0.4 },
      0.3,
    )
    // der Wie-Text kommt mit dem Panel herein, kein leerer Block
    .from(
      ".split-col--right .split-panel--text > :not(.split-big)",
      { autoAlpha: 0, filter: "blur(14px)", y: 30, stagger: 0.07, duration: 0.5 },
      0.4,
    )
    .to({}, { duration: 0.2 }, 1.3);
}

/* ---------- 1.6 Rolle: Vorstand ... Betrieb, aus dem Gekritzel wird eine klare Linie ---------- */
const roleSec = document.querySelector(".role");
if (roleSec) {
  const path = roleSec.querySelector(".role-path");
  const dot = roleSec.querySelector(".role-dot");
  const COILS = 8;
  const PTS = 180;
  // tangle 1 = verknäuelte Bleistiftschleifen, 0 = weit schwingende S-Kurve
  const st = { tangle: 1, drawn: 0, weight: 2 };
  const pointAt = (t) => {
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.55);
    const w = Math.PI * 2 * COILS;
    const swoosh = 100 - 62 * Math.sin(Math.PI * 2 * t) * (0.6 + 0.4 * t);
    const x = 1000 * t + st.tangle * 78 * env * Math.cos(w * t + 1.4);
    const y = swoosh * (1 - st.tangle) + st.tangle * (100 + 86 * env * Math.sin(w * t + 1.4));
    return [x, y];
  };
  const drawRole = () => {
    let d = "";
    for (let i = 0; i <= PTS; i++) {
      const [x, y] = pointAt(i / PTS);
      d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    path.setAttribute("d", d);
    path.setAttribute("stroke-width", st.weight.toFixed(2));
    const len = path.getTotalLength();
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = `${len * (1 - st.drawn)}`;
    // der orange Punkt läuft an der Spitze der Linie entlang
    const [px, py] = pointAt(Math.min(1, st.drawn));
    dot.style.left = `${px / 10}%`;
    dot.style.top = `${(py / 200) * 100}%`;
    dot.style.opacity = st.drawn > 0.02 ? "1" : "0";
  };
  drawRole();
  gsap
    .timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: ".role-bridge", start: "top 90%", end: "top 30%", scrub: 0.8 },
    })
    .fromTo(
      ".role-word--l",
      { autoAlpha: 0, x: -40, filter: "blur(12px)" },
      { autoAlpha: 1, x: 0, filter: "blur(0px)", duration: 0.4 },
      0,
    )
    .fromTo(
      ".role-word--r",
      { autoAlpha: 0, x: 40, filter: "blur(12px)" },
      { autoAlpha: 1, x: 0, filter: "blur(0px)", duration: 0.4 },
      0.08,
    )
    // erst wird gekritzelt ...
    .to(st, { drawn: 1, duration: 0.7, ease: "power1.inOut", onUpdate: drawRole }, 0.1)
    // ... dann entwirrt sich die Linie zur klaren, schwungvollen Kurve
    .to(st, { tangle: 0, duration: 0.55, ease: "power2.inOut", onUpdate: drawRole }, 0.5)
    .to(st, { weight: 5, duration: 0.5, onUpdate: drawRole }, 0.55);
  window.addEventListener("resize", drawRole);
}

/* ---------- 1.7 Leistungen: Blätter hängen an der Leine ---------- */
const sheetsEl = document.querySelector(".sheets");
if (sheetsEl) {
  gsap.set(".clothesline", { scaleX: 0 });
  gsap
    .timeline({ scrollTrigger: { trigger: sheetsEl, start: "top 88%", once: true } })
    .to(".clothesline", { scaleX: 1, duration: 1.1, ease: "power2.inOut" }, 0)
    .from(
      ".sheet",
      { y: -36, autoAlpha: 0, filter: "blur(12px)", stagger: 0.12, duration: 0.9, ease: "power3.out" },
      0.5,
    )
    // danach übernimmt wieder das CSS (Hover-Blättern)
    .add(() => gsap.set(".sheet", { clearProps: "transform,filter,opacity,visibility" }));
}

/* ---------- 1.8 Proof: horizontaler Projektlog, die Linie ist die Zeitachse ---------- */
const proofSec = document.querySelector(".proof");
if (proofSec && !staticMotion) {
  const track = proofSec.querySelector(".proof-track");
  const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
  const move = gsap.to(track, {
    x: () => -dist(),
    ease: "none",
    scrollTrigger: {
      trigger: proofSec,
      start: "top top",
      end: () => `+=${dist()}`,
      pin: ".proof-inner",
      scrub: 0.8,
      invalidateOnRefresh: true,
    },
  });
  gsap.set(".proof-axis", { scaleX: 0 });
  gsap.to(".proof-axis", {
    scaleX: 1,
    duration: 1.4,
    ease: "power2.inOut",
    scrollTrigger: { trigger: proofSec, start: "top 88%", once: true },
  });

  // zu jedem Jahr ein anderes Foto, mit Blur überblendet
  const photos = [...proofSec.querySelectorAll(".proof-photo img")];
  gsap.set(photos.slice(1), { autoAlpha: 0, filter: "blur(14px)", scale: 1.06 });
  let shown = 0;
  const showPhoto = (i) => {
    if (i === shown) return;
    shown = i;
    photos.forEach((im, k) =>
      gsap.to(im, {
        autoAlpha: k === i ? 1 : 0,
        filter: k === i ? "blur(0px)" : "blur(14px)",
        scale: k === i ? 1 : 1.06,
        duration: 0.9,
        ease: "power2.out",
        overwrite: true,
      }),
    );
  };
  proofSec.querySelectorAll(".log-page").forEach((el, i) =>
    ScrollTrigger.create({
      trigger: el,
      containerAnimation: move,
      start: "left 78%",
      onEnter: () => showPhoto(i),
      onLeaveBack: () => showPhoto(Math.max(0, i - 1)),
    }),
  );

  proofSec.querySelectorAll(".log-page, .proof-end").forEach((el) =>
    gsap.from(el, {
      autoAlpha: 0,
      y: 40,
      filter: "blur(10px)",
      duration: 0.8,
      ease: "power3.out",
      scrollTrigger: {
        trigger: el,
        containerAnimation: move,
        start: "left 104%",
        toggleActions: "play none none reverse",
      },
    }),
  );
} else if (proofSec) {
  gsap.from(".log-page", {
    scrollTrigger: { trigger: proofSec, start: "top 80%", once: true },
    autoAlpha: 0,
    y: 28,
    filter: "blur(10px)",
    stagger: 0.12,
    duration: 0.9,
  });
}

/* ---------- 1.10 Kontakt: die Linie läuft in die Unterschrift ---------- */
const contactLine = document.querySelector(".contact-line");
if (contactLine) {
  gsap.set(contactLine, { scaleX: 0 });
  ScrollTrigger.create({
    trigger: ".contact-end",
    start: "top 92%",
    once: true,
    onEnter: () => {
      gsap.to(contactLine, { scaleX: 1, duration: 1.4, ease: "power2.inOut" });
      writeSignature(".contact-sign", 1);
    },
  });
}

/* ---------- logo: ripple out through the seven bands on hover ---------- */
const logo = document.querySelector(".logo");
// innermost band first, so the wave reads as travelling outward
const bands = [...document.querySelectorAll(".wave-band")].sort(
  (a, b) => a.getBBox().width - b.getBBox().width,
);

const ripple = gsap
  .timeline({ paused: true })
  .to(bands, {
    scale: 1.14,
    opacity: 0.45,
    transformOrigin: "0% 100%",
    duration: 0.32,
    ease: "sine.out",
    stagger: 0.05,
  })
  .to(
    bands,
    {
      scale: 1,
      opacity: 1,
      duration: 0.45,
      ease: "elastic.out(1, 0.55)",
      stagger: 0.05,
    },
    0.18,
  );

logo.addEventListener("mouseenter", () => ripple.restart());

/* ---------- Links dieser Art: magnetisch, Orange zeichnet sich aus dem Cursor ---------- */
const pointerFx = window.matchMedia(
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
).matches;
document.querySelectorAll(".lede-link").forEach((link) => {
  // Touch und reduzierte Bewegung: schlichter Farbwechsel per CSS
  if (!pointerFx) return;
  link.classList.add("is-fx");
  const label = link.textContent.trim().replace(/\s+/g, " ");
  link.textContent = "";
  link.setAttribute("aria-label", label);
  const chars = [...label].map((ch) => {
    const c = document.createElement("span");
    c.className = "ll-char";
    c.setAttribute("aria-hidden", "true");
    c.textContent = ch === " " ? "\u00a0" : ch;
    link.append(c);
    return c;
  });

  const xTo = gsap.quickTo(link, "x", { duration: 0.7, ease: "power3.out" });
  const yTo = gsap.quickTo(link, "y", { duration: 0.7, ease: "power3.out" });
  const charY = chars.map((c) => gsap.quickTo(c, "y", { duration: 0.45, ease: "power3.out" }));
  const glow = { r: 0 };
  let mx = -9999;
  let my = -9999;

  // gradient coordinates are per glyph, so the orange spot sits under the pointer tip
  const paint = () => {
    link.style.setProperty("--gr", `${glow.r.toFixed(1)}px`);
    for (const c of chars) {
      const r = c.getBoundingClientRect();
      c.style.setProperty("--gx", `${(mx - r.left).toFixed(1)}px`);
      c.style.setProperty("--gy", `${(my - r.top).toFixed(1)}px`);
    }
    // die orange Fläche des Links folgt demselben Zeiger
    const lr = link.getBoundingClientRect();
    link.style.setProperty("--lkx", `${(mx - lr.left).toFixed(1)}px`);
    link.style.setProperty("--lky", `${(my - lr.top).toFixed(1)}px`);
  };

  link.addEventListener("pointerenter", (e) => {
    mx = e.clientX;
    my = e.clientY;
    gsap.to(glow, { r: 170, duration: 0.8, ease: "power2.out", overwrite: true, onUpdate: paint });
  });
  link.addEventListener("pointermove", (e) => {
    mx = e.clientX;
    my = e.clientY;
    const r = link.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    xTo((mx - cx) * 0.18);
    yTo((my - cy) * 0.28);
    // letters give way: pointer from above pushes them down, from below lifts them
    const dir = gsap.utils.clamp(-1, 1, (my - cy) / (r.height / 2));
    chars.forEach((c, i) => {
      const cr = c.getBoundingClientRect();
      const dx = mx - (cr.left + cr.width / 2);
      charY[i](-dir * 5 * Math.exp(-(dx * dx) / (2 * 30 * 30)));
    });
    paint();
  });
  link.addEventListener("pointerleave", () => {
    xTo(0);
    yTo(0);
    charY.forEach((f) => f(0));
    gsap.to(glow, { r: 0, duration: 0.7, ease: "power2.inOut", overwrite: true, onUpdate: paint });
  });
});


document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    if (a.dataset.contact) return;
    const id = a.getAttribute("href");
    if (id.length < 2) return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(id === "#leistungen" ? window.innerHeight * 2.55 : target, { offset: 0, duration: 1.6 });
  });
});

/* ---------- Navigation: Pille ab dem Hero, weicht beim Runterscrollen ---------- */
{
  let lastY = 0;
  let hidden = false;
  lenis.on("scroll", (l) => {
    const y = l.scroll;
    siteHeader.classList.toggle("is-pill", y > 120);
    if (y <= 120) hidden = false;
    else if (Math.abs(y - lastY) > 4) hidden = y > lastY;
    lastY = y;
    siteHeader.classList.toggle("nav-hidden", hidden);
  });
  const navLinks = [...document.querySelectorAll(".nav a[data-nav]")];
  const setActive = (id) => navLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.nav === id));
  const map = {
    stage: "stage",
    problem: "",
    "warum-jetzt": "",
    flipchart: "",
    rolle: "",
    fit: "stage",
    proof: "proof",
    ueber: "ueber",
    kontakt: "kontakt",
  };
  Object.entries(map).forEach(([id, nav]) =>
    ScrollTrigger.create({
      trigger: `#${id}`,
      start: "top 55%",
      end: "bottom 55%",
      onToggle: (self) => self.isActive && setActive(nav),
    }),
  );
}

/* keep the pin honest when fonts land or the viewport changes */
document.fonts?.ready.then(() => ScrollTrigger.refresh());
window.addEventListener("resize", () => ScrollTrigger.refresh());
