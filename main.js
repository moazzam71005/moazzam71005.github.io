const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const press = (group, on) => group.forEach((b) => b.setAttribute("aria-pressed", b === on));

/* ---------- nav: mark the section you are reading ---------- */
{
  const links = $$(".nav nav a");
  const parts = links.map((a) => $(a.hash));
  const mark = () => {
    const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    let at = -1;
    parts.forEach((p, i) => { if (p.getBoundingClientRect().top < innerHeight * 0.35) at = i; });
    if (end) at = parts.length - 1;
    links.forEach((a, i) => (i === at ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  };
  addEventListener("scroll", mark, { passive: true });
  addEventListener("resize", mark);
  mark();
}

/* ---------- reader guide; a link ending in ?for=hiring opens that view ---------- */
{
  const btns = $$("#who button");
  const pick = (b) => {
    press(btns, b);
    $$("[data-brief]").forEach((l) => { l.hidden = l.dataset.brief !== b.dataset.for; });
  };
  btns.forEach((b) => b.addEventListener("click", () => pick(b)));
  const asked = new URLSearchParams(location.search).get("for");
  pick(btns.find((b) => b.dataset.for === asked) || btns[0]);
}

/* ---------- projects filter ---------- */
{
  const btns = $$("#filter button");
  btns.forEach((b) => b.addEventListener("click", () => {
    press(btns, b);
    $$("#list > li").forEach((li) => { li.hidden = !!b.dataset.k && !li.dataset.kind.split(" ").includes(b.dataset.k); });
  }));
}

/* ---------- paper: compare slider and scores ---------- */
{
  const w = $("#wipe"), i = $("input", w);
  const draw = () => w.style.setProperty("--x", i.value + "%");
  i.addEventListener("input", draw);   // keyboard
  const drag = (e) => { const b = w.getBoundingClientRect(); i.value = (e.clientX - b.left) / b.width * 100; draw(); };
  w.addEventListener("pointerdown", (e) => { if (e.button) return; w.setPointerCapture(e.pointerId); drag(e); });
  w.addEventListener("pointermove", (e) => { if (w.hasPointerCapture(e.pointerId)) drag(e); });
  const btns = $$("#scores button");
  btns.forEach((b) => b.addEventListener("click", () => { press(btns, b); $("#score-text").textContent = b.dataset.t; }));
}

/* ---------- gallery ---------- */
{
  const photos = [...(window.PHOTOS || [])].sort((a, b) => b.date.localeCompare(a.date));
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const nice = (d) => { const [y, m, day] = d.split("-"); return [day && +day, m && months[m - 1], y].filter(Boolean).join(" "); };
  const box = $("#photos"), view = $("#viewer"), stage = $("#v-stage"), time = $("#v-time");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let at = 0, moving = 0;

  // The window takes on a dark shade of the photo's own colour.
  const shade = (img) => {
    try {
      const c = document.createElement("canvas"); c.width = c.height = 1;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0, 1, 1);
      const rgb = [...g.getImageData(0, 0, 1, 1).data].slice(0, 3), mid = (rgb[0] + rgb[1] + rgb[2]) / 3 || 1;
      return `rgb(${rgb.map((v) => Math.round(Math.min(64, Math.max(8, (mid + (v - mid) * 2) * 34 / mid)))).join(" ")})`;
    } catch { return ""; }
  };
  const label = (n) => {
    at = n;
    const p = photos[n], img = stage.children[n].firstChild, chip = $$("button", time)[n];
    $("#v-cap").textContent = p.caption; $("#v-date").textContent = nice(p.date); $("#v-count").textContent = `${n + 1} of ${photos.length}`;
    $$("[aria-current]", time).forEach((b) => b.removeAttribute("aria-current"));
    chip.setAttribute("aria-current", "true");
    const c = chip.getBoundingClientRect(), t = time.getBoundingClientRect();
    time.scrollBy({ left: c.left + c.width / 2 - t.left - t.width / 2, behavior: calm.matches ? "auto" : "smooth" });
    img.loading = "eager";
    const tint = () => { if (at === n) view.style.setProperty("--room", shade(img)); };
    img.complete && img.naturalWidth ? tint() : img.addEventListener("load", tint, { once: true });
  };
  const go = (n, jump) => {
    n = (n + photos.length) % photos.length;
    const near = !jump && Math.abs(n - at) === 1 && !calm.matches;
    clearTimeout(moving); moving = setTimeout(() => { moving = 0; }, near ? 700 : 100);
    stage.scrollTo({ left: n * stage.clientWidth, behavior: near ? "smooth" : "instant" });
    label(n);
  };
  const build = () => {
    let year, group;
    photos.forEach((p, n) => {
      const slide = document.createElement("div"), big = new Image(p.w, p.h);
      big.loading = "lazy"; big.src = "gallery/" + p.file; big.alt = p.caption;
      slide.append(big); stage.append(slide);
      if (p.date.slice(0, 4) !== year) {
        year = p.date.slice(0, 4); group = document.createElement("li");
        const y = document.createElement("b"); y.textContent = year; group.append(y); time.append(group);
      }
      const chip = document.createElement("button"), small = new Image();
      chip.type = "button"; chip.setAttribute("aria-label", p.caption);
      small.src = "gallery/" + p.file; small.alt = ""; chip.append(small);
      chip.addEventListener("click", () => go(n));
      group.append(chip);
    });
  };
  // The photo grows out of the one you clicked, and goes back to its place on closing.
  let tagged = null;
  const tag = (img) => {   // only one picture may carry the motion label at a time
    if (tagged) tagged.style.viewTransitionName = "";
    tagged = img;
    if (img) img.style.viewTransitionName = "photo";
  };
  const morph = async (from, change, to) => {
    if (!document.startViewTransition || calm.matches) { change(); return; }
    tag(from);
    let end;
    const t = document.startViewTransition(async () => {
      tag(null); change(); end = to(); tag(end);
      if (end) await end.decode().catch(() => {});
    });
    t.ready.catch(() => {});   // closing or clicking mid-motion simply cuts it short
    try { await t.finished; } catch (e) { if (e.name !== "AbortError") throw e; }
    if (tagged === end) tag(null);
  };
  const open = (n) => {
    if (!stage.children.length) build();
    stage.children[n].firstChild.loading = "eager";
    morph(box.children[n].firstChild, () => { if (!view.open) view.showModal(); go(n, true); $("#v-next").focus({ preventScroll: true }); }, () => stage.children[n].firstChild);
  };
  const shut = () => {
    if (!view.open) return;
    const card = box.children[at];
    morph(stage.children[at].firstChild, () => {
      view.close();
      if (!card.hidden) { card.scrollIntoView({ block: "nearest", behavior: "instant" }); card.focus({ preventScroll: true }); }
    }, () => (card.hidden ? null : card.firstChild));
  };
  box.replaceChildren();   // drop the no-JavaScript note, so children line up with photos
  photos.forEach((p, n) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "photo";
    const img = new Image();
    img.loading = "lazy"; img.alt = "";
    const fit = (w, h) => { b.style.setProperty("--r", w / h); };
    if (p.w && p.h) { img.width = p.w; img.height = p.h; fit(p.w, p.h); }
    else img.addEventListener("load", () => fit(img.naturalWidth, img.naturalHeight));
    img.src = "gallery/" + p.file;
    const cap = document.createElement("span"), when = document.createElement("time");
    cap.textContent = p.caption; when.textContent = nice(p.date);
    b.append(img, cap, when);
    b.addEventListener("click", () => open(n));
    b.hidden = n >= 8;
    box.append(b);
  });
  const more = $("#more");
  more.hidden = photos.length <= 8;
  more.textContent = `Show all ${photos.length} photos`;
  more.addEventListener("click", () => {
    const rest = [...box.children].slice(8);
    rest.forEach((b) => { b.hidden = false; });
    more.hidden = true; rest[0].focus();
  });
  $("#v-prev").addEventListener("click", () => go(at - 1));
  $("#v-next").addEventListener("click", () => go(at + 1));
  $("#v-close").addEventListener("click", shut);
  view.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
  view.addEventListener("click", (e) => { if (e.target === view) shut(); });
  view.addEventListener("keydown", (e) => {
    const n = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: photos.length - 1 }[e.key];
    if (n !== undefined) { e.preventDefault(); go(n); }
  });
  // Swiping scrolls the stage itself, so follow wherever it lands.
  ["pointerdown", "touchstart", "wheel"].forEach((t) => stage.addEventListener(t, () => { clearTimeout(moving); moving = 0; }, { passive: true }));
  stage.addEventListener("scroll", () => {
    const n = Math.round(stage.scrollLeft / stage.clientWidth);
    if (!moving && view.open && n !== at && photos[n]) label(n);
  }, { passive: true });
  window.addEventListener("resize", () => { if (view.open) go(at, true); });
}

/* ---------- copy buttons ---------- */
$$("[data-copy]").forEach((b) => {
  const label = b.textContent;
  b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; }
    catch { b.textContent = "Copying is blocked here"; }
    setTimeout(() => { b.textContent = label; }, 2000);
  });
});
