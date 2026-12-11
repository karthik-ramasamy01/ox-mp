const ENQUIRY_EMAIL = "info@oxfordmasterpainters.co.uk";
const WHATSAPP = "447577846896";
// Paste your Formspree form address here (e.g. "https://formspree.io/f/abcdwxyz") so enquiries
// arrive straight in your inbox. While it's empty, "Send enquiry" opens the visitor's email app instead.
const FORM_ENDPOINT = "";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches;
const hasGsap = !!(window.gsap && window.ScrollTrigger);
const motion = hasGsap && !reduceMotion;
if (hasGsap) gsap.registerPlugin(ScrollTrigger);

// Oxford-named colours (ours, for fun — real paint is matched to the client's chosen brand).
const PAINTS = [
  { name: "Merton Brick",       hex: "#B5553C" },
  { name: "Christ Church Ochre", hex: "#D9A441" },
  { name: "Port Meadow",        hex: "#6F8B5E" },
  { name: "Cherwell",           hex: "#3D6A84" },
  { name: "Isis Mist",          hex: "#B9C7C4" },
  { name: "Radcliffe Ink",      hex: "#1E2A2B" },
  { name: "Summertown White",   hex: "#F6F2EA" },
  { name: "Bodleian Stone",     hex: "#E9DFC9" },
  { name: "Jericho Sage",       hex: "#A3AE8E" },
  { name: "Magdalen Rose",      hex: "#D4A5A0" },
  { name: "Headington Clay",    hex: "#C08A68" },
  { name: "Cowley Slate",       hex: "#5B6670" },
];
const paintByName = (n) => PAINTS.find((p) => p.name === n);

/* ── Smooth scroll ──────────────────────────────────────────────── */
let lenis = null;
if (window.Lenis && !reduceMotion) {
  lenis = new Lenis({ lerp: 0.1 });
  if (hasGsap) {
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
}
function scrollToTarget(target) {
  if (lenis) lenis.scrollTo(target, { offset: target === 0 ? 0 : -70, duration: 1.4 });
  else if (target === 0) scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  else target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute("href").split("?")[0];
  const target = id === "#top" ? 0 : $(id);
  if (target === null) return;
  e.preventDefault();
  menu.close();
  scrollToTarget(target);
});

/* ── Header, mobile menu, phone dock ────────────────────────────── */
const menu = (() => {
  const btn = $(".top__menu"), panel = $("#menu");
  const open = () => {
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add("is-open"));
    btn.setAttribute("aria-expanded", "true");
    btn.querySelector("span").textContent = "Close";
    lenis && lenis.stop();
  };
  const close = () => {
    if (btn.getAttribute("aria-expanded") !== "true") return;
    panel.classList.remove("is-open");
    btn.setAttribute("aria-expanded", "false");
    btn.querySelector("span").textContent = "Menu";
    lenis && lenis.start();
    setTimeout(() => { if (!panel.classList.contains("is-open")) panel.hidden = true; }, 600);
  };
  btn.addEventListener("click", () => (btn.getAttribute("aria-expanded") === "true" ? close() : open()));
  addEventListener("keydown", (e) => e.key === "Escape" && close());
  return { close };
})();

(() => {
  const top = $(".top"), dock = $(".dock");
  let lastY = scrollY;
  addEventListener("scroll", () => {
    const y = scrollY;
    top.classList.toggle("is-hidden", y > lastY && y > 300);
    dock.classList.toggle("is-on", y > innerHeight * 0.6);
    lastY = y;
  }, { passive: true });
})();

/* ── Custom cursor ──────────────────────────────────────────────── */
const cursor = (() => {
  const el = $(".cursor");
  if (!finePointer || reduceMotion) return { refresh() {} };
  root.classList.add("has-cursor");
  let x = -100, y = -100, cx = x, cy = y, mode = "";

  addEventListener("pointermove", (e) => { x = e.clientX; y = e.clientY; el.classList.remove("is-hidden"); }, { passive: true });
  document.addEventListener("pointerleave", () => el.classList.add("is-hidden"));
  (function loop() {
    cx += (x - cx) * 0.28; cy += (y - cy) * 0.28;
    el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    requestAnimationFrame(loop);
  })();

  function apply() { el.classList.toggle("is-link", mode === "link"); }
  document.addEventListener("pointerover", (e) => {
    mode = e.target.closest("a, button, label, [data-part], .tilt, .fchip") ? "link" : "";
    apply();
  });
  return { refresh: apply };
})();

/* ── Room visualiser ────────────────────────────────────────────── */
const room = (() => {
  const SCENES = {
    living:  { label: "Living room",    parts: { walls: "Walls", woodwork: "Woodwork", door: "Door", ceiling: "Ceiling" },
               start: { walls: "Jericho Sage", woodwork: "Summertown White", door: "Cherwell", ceiling: "Summertown White" } },
    bedroom: { label: "Bedroom",        parts: { feature: "Feature wall", walls: "Walls", woodwork: "Woodwork", ceiling: "Ceiling" },
               start: { feature: "Cowley Slate", walls: "Bodleian Stone", woodwork: "Summertown White", ceiling: "Summertown White" } },
    kitchen: { label: "Kitchen",        parts: { cabinets: "Cabinets", walls: "Walls", woodwork: "Woodwork", ceiling: "Ceiling" },
               start: { cabinets: "Port Meadow", walls: "Summertown White", woodwork: "Summertown White", ceiling: "Summertown White" } },
    front:   { label: "Front of house", parts: { walls: "Walls", trim: "Windows & trim", door: "Front door", railings: "Railings" },
               start: { walls: "Isis Mist", trim: "Summertown White", door: "Merton Brick", railings: "Radcliffe Ink" } },
  };
  const LIGHTS = { morning: "Morning", day: "Daylight", evening: "Evening", lamp: "Lamp-lit" };
  const state = Object.fromEntries(Object.entries(SCENES).map(([k, s]) => [k, { ...s.start }]));
  let scene = "living", part = "walls", light = "day";

  const stage = $(".room__stage"), pal = $(".palette"), partsBox = $(".parts");
  const caption = $("#room-caption"), msgEl = $("#vis-msg");
  const slug = (n) => n.toLowerCase().replace(/[^a-z]+/g, "-");
  const bySlug = (s) => PAINTS.find((p) => slug(p.name) === s);
  const svgOf = (k) => $(`.room__svg[data-scene="${k}"]`);

  // railings on the house front: a row of bars with spear tops
  const rails = $("#rails-x");
  if (rails) {
    let bars = "";
    for (const [a, b] of [[156, 330], [476, 650]]) {
      for (let x = a; x <= b; x += 14) bars += `<rect x="${x - 1.5}" y="446" width="3" height="58"/><path d="M${x - 4} 448l4-9 4 9z"/>`;
    }
    rails.innerHTML = bars;
  }

  PAINTS.forEach((p) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.dataset.name = p.name;
    b.style.setProperty("--c", p.hex);
    b.innerHTML = `<span class="sw"></span><span class="nm">${p.name}</span>`;
    b.addEventListener("click", () => { state[scene][part] = p.name; render(); });
    pal.appendChild(b);
  });

  function buildParts() {
    partsBox.innerHTML = "";
    for (const [k, label] of Object.entries(SCENES[scene].parts)) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.dataset.part = k;
      b.textContent = label;
      b.addEventListener("click", () => selectPart(k));
      partsBox.appendChild(b);
    }
  }

  function selectPart(next) {
    part = next;
    $$("button", partsBox).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.part === part)));
    const els = $$(`[data-part="${part}"]`, svgOf(scene));
    els.forEach((e) => e.classList.add("is-target"));
    setTimeout(() => els.forEach((e) => e.classList.remove("is-target")), 500);
    render();
  }

  function selectScene(next) {
    scene = next;
    $$(".scenes button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.scene === scene)));
    $$(".room__svg").forEach((s) => s.classList.toggle("is-on", s.dataset.scene === scene));
    stage.dataset.scene = scene;
    buildParts();
    selectPart(Object.keys(SCENES[scene].parts)[0]);
  }

  function setLight(next) {
    light = next;
    stage.dataset.light = light;
    $$(".lights button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.light === light)));
    caption.textContent = summary();
  }

  function render() {
    for (const [k, name] of Object.entries(state[scene])) {
      $$(`[data-part="${k}"]`, svgOf(scene)).forEach((e) => { e.style.fill = paintByName(name).hex; });
    }
    $$("button", pal).forEach((b) => b.setAttribute("aria-checked", String(b.dataset.name === state[scene][part])));
    caption.textContent = summary();
  }

  const summary = () => `${SCENES[scene].label} · ` +
    Object.entries(SCENES[scene].parts).map(([k, label]) => `${label}: ${state[scene][k]}`).join(" · ") +
    (light === "day" ? "" : ` · ${LIGHTS[light]}`);

  // a link that reopens this exact room, colours and light
  function shareLink() {
    const q = new URLSearchParams({ room: scene, light });
    for (const [k, v] of Object.entries(state[scene])) q.set(k, slug(v));
    return `${location.origin}${location.pathname}#colours?${q.toString()}`;
  }

  function readLink() {
    const m = location.hash.match(/^#colours\?(.+)$/);
    if (!m) return false;
    const q = new URLSearchParams(m[1]);
    const sc = q.get("room");
    if (!SCENES[sc]) return false;
    for (const k of Object.keys(SCENES[sc].parts)) {
      const p = bySlug(q.get(k) || "");
      if (p) state[sc][k] = p.name;
    }
    selectScene(sc);
    if (LIGHTS[q.get("light")]) setLight(q.get("light"));
    return true;
  }

  $$(".scenes button").forEach((b) => b.addEventListener("click", () => selectScene(b.dataset.scene)));
  $$(".lights button").forEach((b) => b.addEventListener("click", () => setLight(b.dataset.light)));
  $$(".room__svg").forEach((svg) => svg.addEventListener("click", (e) => {
    const el = e.target.closest("[data-part]");
    if (el && SCENES[scene].parts[el.dataset.part]) selectPart(el.dataset.part);
  }));

  $("#vis-share").addEventListener("click", async () => {
    const url = shareLink();
    const text = `My colour ideas for the ${SCENES[scene].label.toLowerCase()}: ${summary()}`;
    try {
      if (navigator.share) { await navigator.share({ title: "My Oxford Master Painters colours", text, url }); return; }
      await navigator.clipboard.writeText(url);
      msgEl.textContent = "Link copied — paste it into WhatsApp, a text or an email.";
    } catch (_) {
      msgEl.textContent = url;
    }
  });

  $("#vis-send").addEventListener("click", () => {
    const details = $("#wiz-details");
    const line = `Colour ideas — ${summary()}\n${shareLink()}`;
    details.value = details.value ? `${line}\n${details.value}` : line;
    const job = $(`#wiz input[value="${scene === "front" ? "Exterior" : "Interior"}"]`);
    if (job) job.checked = true;
    scrollToTarget($("#quote"));
  });

  buildParts();
  selectPart("walls");
  setLight("day");
  // Each scene starts with its own colours painted in.
  for (const k of Object.keys(SCENES)) {
    for (const [p, name] of Object.entries(state[k])) $$(`[data-part="${p}"]`, svgOf(k)).forEach((e) => { e.style.fill = paintByName(name).hex; });
  }
  return { readLink };
})();

/* ── Quote wizard ───────────────────────────────────────────────── */
(() => {
  const form = $("#wiz");
  const steps = $$(".wiz__step", form);
  const back = $("#wiz-back"), next = $("#wiz-next"), send = $("#wiz-send");
  const label = $("#wiz-step"), bar = $("#wiz-bar"), msg = $("#form-msg");
  let step = 1;

  function show(n) {
    step = n;
    steps.forEach((s) => s.classList.toggle("is-on", Number(s.dataset.step) === n));
    label.textContent = `Step ${n} of ${steps.length}`;
    bar.style.strokeDashoffset = String(300 - (300 * n) / steps.length);
    back.hidden = n === 1;
    next.hidden = n === steps.length;
    send.hidden = n !== steps.length;
    msg.textContent = "";
  }

  next.addEventListener("click", () => {
    if (step === 1 && !$$('input[name="job"]:checked', form).length) {
      msg.textContent = "Pick at least one — or “Not sure yet”.";
      return;
    }
    show(step + 1);
  });
  back.addEventListener("click", () => show(step - 1));

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(form);
    let ok = true;
    for (const name of ["name", "phone"]) {
      const bad = !String(data.get(name) || "").trim();
      form.elements[name].setAttribute("aria-invalid", String(bad));
      if (bad) ok = false;
    }
    if (!ok) { msg.textContent = "Just need your name and a phone number."; return; }

    const jobs = data.getAll("job").join(", ") || "Not specified";
    const text = [
      "Hello Oxford Master Painters, I'd like a quote.",
      "",
      `Job: ${jobs}`,
      `Property: ${data.get("property") || "-"}`,
      `How much: ${data.get("size") || "-"}`,
      `When: ${data.get("when") || "-"}`,
      `Name: ${data.get("name")}`,
      `Phone: ${data.get("phone")}`,
      `Email: ${data.get("email") || "-"}`,
      `Postcode: ${data.get("postcode") || "-"}`,
      "",
      String(data.get("details") || ""),
    ].join("\n");

    if (e.submitter && e.submitter.dataset.via === "whatsapp") {
      window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      msg.textContent = "Opening WhatsApp…";
      return;
    }
    const subject = `Quote request — ${jobs}`;
    if (!FORM_ENDPOINT) {
      location.href = `mailto:${ENQUIRY_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      msg.textContent = "Opening your email app… if nothing happens, call 07577 846896.";
      return;
    }
    if (String(data.get("_gotcha") || "")) return; // a bot filled the hidden field
    data.set("_subject", subject);
    data.set("job", jobs);
    const sendBtn = form.querySelector('[data-via="send"]');
    sendBtn.disabled = true;
    msg.textContent = "Sending…";
    fetch(FORM_ENDPOINT, { method: "POST", body: data, headers: { Accept: "application/json" } })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        const first = String(data.get("name")).trim().split(/\s+/)[0];
        form.innerHTML = `<div class="wiz__done">
            <span class="wiz__tick" aria-hidden="true">✓</span>
            <h3>Thanks, ${first.replace(/[<>&"]/g, "")}.</h3>
            <p>We've got your enquiry. We'll call you on the number you gave to arrange a free visit, then give you an accurate written quote.</p>
            <p class="wiz__privacy">In a hurry? Call <a href="tel:+447577846896">07577 846896</a>.</p>
          </div>`;
      })
      .catch(() => {
        sendBtn.disabled = false;
        msg.innerHTML = 'Sorry, that didn\'t send. Please call <a href="tel:+447577846896">07577 846896</a> or <a href="mailto:' + ENQUIRY_EMAIL + '">email us</a>.';
      });
  });

  show(1);
})();

$("#year").textContent = new Date().getFullYear();

/* ── Motion (GSAP) ──────────────────────────────────────────────── */
function buildDrips() {
  const svg = $(".drips");
  const drips = [[40, 18, 60], [150, 10, 110], [230, 22, 80], [390, 12, 130], [520, 16, 70], [610, 9, 100],
                 [760, 20, 120], [880, 11, 64], [990, 18, 136], [1120, 12, 84], [1240, 22, 108], [1370, 10, 72]];
  svg.innerHTML = `<rect width="1440" height="4"/>` + drips.map(([x, w, len]) =>
    `<path d="M${x} 0h${w}v${len - w / 2}a${w / 2} ${w / 2} 0 0 1 ${-w} 0z"/>`).join("");
}
buildDrips();

function intro() {
  if (motion) gsap.from(".top", { yPercent: -100, duration: 0.8, ease: "power3.out" });
  // The hero animates in when it comes into view (straight away, or after the 3D story).
  const parts = ".hero__kicker, .hero__lede, .hero__actions > *, .hero__badge";
  if (motion) {
    gsap.set(".hero__title .ln > span", { yPercent: 110 });
    gsap.set(parts, { y: 24, opacity: 0 });
    gsap.set(".fchip--dad", { y: 80, rotate: -16, opacity: 0 });
    gsap.set(".fchip--son", { y: 140, x: -60, rotate: 2, opacity: 0 });
    gsap.set(".family__cap > *", { y: 30, opacity: 0 });
  }
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    if (!motion) return;
    gsap.to(".hero__title .ln > span", { yPercent: 0, duration: 1.15, ease: "expo.out", stagger: 0.09 });
    gsap.to(parts, { y: 0, opacity: 1, duration: 0.9, ease: "power3.out", stagger: 0.07, delay: 0.25 });
    gsap.to(".fchip--dad", { y: 0, rotate: -7, opacity: 1, duration: 1.2, ease: "expo.out", delay: 0.15 });
    gsap.to(".fchip--son", { y: 0, x: 0, rotate: 6, opacity: 1, duration: 1.3, ease: "expo.out", delay: 0.35 });
    gsap.to(".family__cap > *", { y: 0, opacity: 1, duration: 0.9, ease: "power3.out", stagger: 0.1, delay: 0.6 });
  }, { threshold: 0.2 });
  io.observe($(".hero"));
}

function loader(done) {
  let seen = false;
  try { seen = sessionStorage.getItem("omp-seen") === "1"; sessionStorage.setItem("omp-seen", "1"); } catch (_) {}
  if (!motion || seen) { root.classList.remove("loading"); done(); return; }

  const num = $("#loader-num");
  const count = { v: 0 };
  gsap.set(".loader__logo .paint", { clipPath: "inset(0% 0% 100% 0%)" });
  gsap.set(".loader__logo .drip", { scaleY: 0, transformOrigin: "50% 0%" });
  gsap.timeline({ onComplete: () => root.classList.remove("loading") })
    .to(count, { v: 100, duration: 1.6, ease: "power2.inOut", onUpdate: () => { num.textContent = String(Math.round(count.v)).padStart(2, "0"); } }, 0)
    .to(".loader__logo .paint", { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, ease: "power2.inOut" }, 0.1)
    .to(".loader__logo .drip", { scaleY: 1, duration: 0.7, ease: "power2.out", stagger: 0.12 }, 0.8)
    .to(".loader__coat", { yPercent: -100, duration: 0.6, ease: "power3.inOut", stagger: 0.08 }, 1.7)
    .set(".loader", { background: "transparent" })
    .set(".loader__inner", { opacity: 0 })
    .add(done, "-=.1")
    .to(".loader__coat", { yPercent: -200, duration: 0.75, ease: "power3.inOut", stagger: 0.08 });
}

function scrollScenes() {
  // generic reveals
  const items = $$(".sec-head > :not(h2), .quote, .readmore, .room, .vis__panel, .wiz, .contact li, .quote-sec__intro > p, .visit li, .faq__item, .dial__cap, .marquee");
  gsap.set(items, { y: 40, opacity: 0 });
  const show = (els) => gsap.to(els, { y: 0, opacity: 1, duration: 0.9, ease: "power3.out", stagger: 0.08, overwrite: true });
  const io = new IntersectionObserver((entries) => {
    const els = entries.filter((e) => e.isIntersecting).map((e) => e.target);
    els.forEach((el) => io.unobserve(el));
    if (els.length) show(els);
  }, { rootMargin: "0px 0px -8% 0px" });
  items.forEach((el) => io.observe(el));

  // counters
  $$(".spec .num[data-count]").forEach((el) => {
    const target = parseFloat(el.dataset.count), dec = Number(el.dataset.dec || 0), o = { v: 0 };
    el.textContent = (0).toFixed(dec);
    gsap.to(o, { v: target, duration: 1.6, ease: "power2.out", scrollTrigger: { trigger: ".spec", start: "top 85%", once: true },
      onUpdate: () => { el.textContent = o.v.toFixed(dec); } });
  });

  // marquee leans with scroll speed
  if (lenis) {
    const skew = gsap.quickTo(".marquee__track", "skewX", { duration: 0.4, ease: "power3" });
    lenis.on("scroll", ({ velocity }) => skew(gsap.utils.clamp(-10, 10, -velocity * 0.35)));
  }

  // services: horizontal colour card on desktop, colour-shifting stack on phones
  const hz = $(".hz"), track = $(".hz__track"), panels = $$(".hz__panel");
  const mm = gsap.matchMedia();
  mm.add("(min-width: 960px)", () => {
    hz.classList.add("is-pinned");
    const dist = () => track.scrollWidth - innerWidth;
    const tween = gsap.to(track, {
      x: () => -dist(), ease: "none",
      scrollTrigger: { trigger: hz, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 },
    });
    panels.forEach((p) => ScrollTrigger.create({
      trigger: p, containerAnimation: tween, start: "left 55%", end: "right 55%",
      onToggle: (s) => { if (s.isActive) hz.style.backgroundColor = p.dataset.bg; },
    }));
    $$(".svc__chip, .paper", hz).forEach((ch) => gsap.from(ch, {
      rotate: -10, yPercent: 18, ease: "none",
      scrollTrigger: { trigger: ch, containerAnimation: tween, start: "left right", end: "center 60%", scrub: true },
    }));
    $$(".svc__body", hz).forEach((b) => gsap.from(b.children, {
      x: 80, opacity: 0, stagger: 0.06, ease: "none",
      scrollTrigger: { trigger: b, containerAnimation: tween, start: "left 95%", end: "left 55%", scrub: true },
    }));
    return () => { hz.classList.remove("is-pinned"); hz.style.backgroundColor = ""; };
  });
  mm.add("(max-width: 959px)", () => {
    panels.forEach((p) => ScrollTrigger.create({
      trigger: p, start: "top 60%", end: "bottom 60%",
      onToggle: (s) => { if (s.isActive) hz.style.backgroundColor = p.dataset.bg; },
    }));
    return () => { hz.style.backgroundColor = ""; };
  });

  // method: layers of the wall build up as you scroll
  $$(".layer").forEach((l) => gsap.from(l, {
    clipPath: "polygon(0% 0%, 0% 0%, 0% 22%, 0% 47%, 0% 71%, 0% 100%, 0% 100%)", ease: "none",
    scrollTrigger: { trigger: l, start: "top 92%", end: "top 60%", scrub: 0.6 },
  }));
  gsap.fromTo(".drips path", { scaleY: 0.15 }, {
    scaleY: 1, ease: "none", stagger: { each: 0.04, from: "random" },
    scrollTrigger: { trigger: ".method", start: "bottom 95%", end: "bottom 35%", scrub: 0.8 },
  });

  // reviews dial
  const dialNum = $(".dial__big"), d = { v: 0 };
  gsap.timeline({ scrollTrigger: { trigger: ".dial", start: "top 80%", once: true } })
    .fromTo(".dial__fill", { strokeDashoffset: 603.2 }, { strokeDashoffset: 12, duration: 1.8, ease: "power3.out" }, 0)
    .to(d, { v: 9.8, duration: 1.8, ease: "power3.out", onUpdate: () => { dialNum.textContent = d.v.toFixed(1); } }, 0);

  // footer wordmark fills with paint
  gsap.fromTo(".foot__word", { "--fill": "0%" }, {
    "--fill": "100%", ease: "none",
    scrollTrigger: { trigger: ".foot", start: "top bottom", end: "bottom bottom", scrub: true },
  });

  // magnetic buttons + tilting paint chips (mouse only)
  if (finePointer) {
    $$(".magnetic").forEach((el) => {
      const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
      const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * 0.3);
        yTo((e.clientY - r.top - r.height / 2) * 0.4);
      });
      el.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
    });
    $$(".tilt").forEach((el) => {
      const sw = $(".svc__swatch", el);
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(el, { rotateY: px * 14, rotateX: -py * 14, transformPerspective: 900, duration: 0.5, ease: "power3" });
        sw.style.setProperty("--gx", `${(px + 0.5) * 100}%`);
        sw.style.setProperty("--gy", `${(py + 0.5) * 100}%`);
      });
      el.addEventListener("pointerleave", () => gsap.to(el, { rotateY: 0, rotateX: 0, duration: 0.8, ease: "elastic.out(1, .5)" }));
    });
  }

  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
  // opening an answer changes the page height; keep scroll animations lined up
  let faqTimer;
  $$(".faq__item").forEach((d) => d.addEventListener("toggle", () => {
    clearTimeout(faqTimer);
    faqTimer = setTimeout(() => ScrollTrigger.refresh(), 350);
  }));
}


/* ── Extra motion: split headings, paint splats, progress line, liquid buttons ── */
function splitHeadings() {
  const heads = $$(".sec-head h2, .hz__intro h2, .quote-sec__intro h2, .svc__body h3, .hz__note h3");
  heads.forEach((h) => {
    h.setAttribute("aria-label", h.textContent.replace(/\s+/g, " ").trim());
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((word) => {
            if (!word) return;
            if (/^\s+$/.test(word)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span");
            w.className = "sp-w";
            w.setAttribute("aria-hidden", "true");
            [...word].forEach((ch) => {
              const c = document.createElement("span");
              c.className = "sp-c";
              c.textContent = ch;
              w.appendChild(c);
            });
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") {
          walk(n);
        }
      });
    };
    walk(h);
    const chars = $$(".sp-c", h);
    gsap.set(chars, { yPercent: 115, rotate: 10, opacity: 0 });
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      gsap.to(chars, { yPercent: 0, rotate: 0, opacity: 1, duration: 0.9, ease: "expo.out", stagger: 0.018 });
    }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(h);
  });
}

function splats() {
  const layer = $(".splats");
  const cols = PAINTS.slice(0, 5).map((p) => p.hex);
  const blob = (r) => {
    const n = 11, pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, rr = r * (0.72 + Math.random() * 0.45);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let d = `M${mid(pts[n - 1], pts[0]).join(" ")}`;
    pts.forEach((p, i) => { d += ` Q${p.join(" ")} ${mid(p, pts[(i + 1) % n]).join(" ")}`; });
    return d + "Z";
  };
  document.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (e.target.closest("a, button, input, textarea, label, select, #wall, .room__svg, .menu")) return;
    const r = 22 + Math.random() * 22, col = cols[Math.floor(Math.random() * cols.length)];
    const drops = Array.from({ length: 4 + Math.floor(Math.random() * 4) }, () => {
      const a = Math.random() * Math.PI * 2, dist = r * (1.25 + Math.random() * 0.9);
      return `<circle cx="${Math.cos(a) * dist}" cy="${Math.sin(a) * dist}" r="${2 + Math.random() * 5}"/>`;
    }).join("");
    const size = r * 5;
    const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    el.setAttribute("class", "splat");
    el.setAttribute("viewBox", `${-size / 2} ${-size / 2} ${size} ${size}`);
    el.setAttribute("width", size);
    el.setAttribute("height", size);
    el.style.left = `${e.clientX - size / 2}px`;
    el.style.top = `${e.clientY - size / 2}px`;
    el.innerHTML = `<g fill="${col}"><path d="${blob(r)}"/>${drops}</g>`;
    layer.appendChild(el);
    gsap.fromTo(el, { scale: 0, rotate: Math.random() * 360, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.45, ease: "back.out(2.6)" });
    gsap.to(el, { opacity: 0, scale: 1.1, delay: 0.9, duration: 0.9, ease: "power2.in", onComplete: () => el.remove() });
  });
}

function extras() {
  splitHeadings();
  splats();
  gsap.to(".progress", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
  $$(".btn").forEach((b) => b.addEventListener("pointerenter", (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty("--x", `${e.clientX - r.left}px`);
    b.style.setProperty("--y", `${e.clientY - r.top}px`);
  }));
}

if (motion) { scrollScenes(); extras(); }
else $(".foot__word").style.setProperty("--fill", "100%");
loader(intro);
if (room.readLink()) setTimeout(() => scrollToTarget($("#colours")), motion ? 900 : 0);
