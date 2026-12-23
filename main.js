const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const press = (group, on) => group.forEach((b) => b.setAttribute("aria-pressed", b === on));

/* ---------- nav: mark the section you are reading ---------- */
{
  // Unsupervised joins the menu once it has a photo to show.
  const none = !(window.PHOTOS || []).some((p) => p.kind === "fun");
  $("#unsupervised").hidden = none; $('.nav a[href="#unsupervised"]').hidden = none;
  const bar = $(".nav nav"), links = $$("a", bar).filter((a) => !a.hidden);
  let was = -1;
  const parts = links.map((a) => $(a.hash));
  const mark = () => {
    const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    let at = -1;
    parts.forEach((p, i) => { if (p.getBoundingClientRect().top < innerHeight * 0.35) at = i; });
    if (end) at = parts.length - 1;
    if (at === was) return;
    was = at;
    links.forEach((a, i) => (i === at ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    // On a phone the menu is wider than the screen, so keep the current name in view.
    const a = links[Math.max(at, 0)];
    bar.scrollTo({ left: a.offsetLeft - bar.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2, behavior: "smooth" });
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
  const all = [...(window.PHOTOS || [])].sort((a, b) => b.date.localeCompare(a.date));
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const nice = (d) => { const [y, m, day] = d.split("-"); return [day && +day, m && months[m - 1], y].filter(Boolean).join(" "); };
  const view = $("#viewer"), stage = $("#v-stage"), time = $("#v-time");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let at = 0, moving = 0;
  let photos = [], cards = [], built = null;   // the set the window is showing: work or fun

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
    $("#v-cap").textContent = p.caption; $("#v-more").textContent = (p.kind === "fun" && p.thoughts) || ""; $("#v-cap").closest("p").scrollTop = 0; $("#v-date").textContent = (p.kind === "fun" && p.album && p.album !== p.caption ? p.album + ", " : "") + nice(p.date); $("#v-count").textContent = `${n + 1} of ${photos.length}`;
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
    built = photos; at = 0;
    stage.replaceChildren(); time.replaceChildren();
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
  const open = (set, n) => {
    ({ photos, cards } = set);
    if (built !== photos) build();
    stage.children[n].firstChild.loading = "eager";
    morph(cards[n].img, () => { if (!view.open) view.showModal(); go(n, true); $("#v-next").focus({ preventScroll: true }); }, () => stage.children[n].firstChild);
  };
  const shut = () => {
    if (!view.open) return;
    const card = cards[at];
    morph(stage.children[at].firstChild, () => {
      view.close();
      if (!card.root.hidden) { card.button.scrollIntoView({ block: "nearest", behavior: "instant" }); card.button.focus({ preventScroll: true }); }
    }, () => (card.root.hidden ? null : card.img));
  };
  const picture = (p, fit) => {
    const img = make("img", { loading: "lazy", alt: "" });
    if (p.w && p.h) { img.width = p.w; img.height = p.h; fit && fit(p.w / p.h); }
    else img.addEventListener("load", () => fit && fit(img.naturalWidth / img.naturalHeight));
    img.src = "gallery/" + p.file;
    return img;
  };
  // Work photos: one button holding the picture, caption and date.
  const workCard = (p) => {
    const root = make("button", { type: "button", className: "photo" });
    const img = picture(p, (r) => root.style.setProperty("--r", r));
    root.append(img, make("span", { textContent: p.caption }), make("time", { textContent: nice(p.date) }));
    return { root, button: root, img };
  };
  const opener = (p, img) => {
    const button = make("button", { type: "button" });
    button.setAttribute("aria-label", "Open photo: " + p.caption);
    button.append(img);
    return button;
  };
  // Fun photos: a picture with a title and whatever I wanted to say about it.
  const single = ([p]) => {
    const root = make("article", { className: "story" }), img = picture(p), button = opener(p, img);
    root.append(button, make("h3", { textContent: p.caption }), make("time", { textContent: nice(p.date) }));
    if (p.thoughts) root.append(make("p", { textContent: p.thoughts }));
    return [{ root, button, img }];
  };
  // Albums: photos from one trip or hobby, side by side under its name. Nothing is cropped:
  // photos in a row share a height, and the rows are split so the block is roughly square.
  const TILES = 5;
  const album = (list) => {
    const root = make("article", { className: "story album" }), shown = list.slice(0, TILES);
    const ratio = (p) => (p.w && p.h ? p.w / p.h : 4 / 3);
    const tall = (row) => 1 / row.reduce((sum, p) => sum + ratio(p), 0);
    const splits = shown.map((_, i) => (i ? [shown.slice(0, i), shown.slice(i)] : [shown]))
      .filter((r) => list.length <= TILES || r.at(-1).length > 1);   // the "+2" sits on a small photo
    const off = (rows) => Math.abs(rows.reduce((sum, r) => sum + tall(r), 0) - 1);
    const rows = splits.reduce((best, r) => (off(r) < off(best) ? r : best));
    const first = nice(list[0].date), last = nice(list.at(-1).date);
    root.append(make("h3", { textContent: list[0].album }),
      make("time", { textContent: (first === last ? first : first + " to " + last) + ", " + list.length + " photos" }));
    const cards = [];
    rows.forEach((row) => {
      const line = make("div", { className: "tiles" });
      row.forEach((p) => {
        const img = picture(p), button = opener(p, img);
        button.style.flexGrow = ratio(p);
        cards.push({ root, button, img }); line.append(button);
      });
      root.append(line);
    });
    const end = cards.at(-1), rest = list.length - shown.length;
    if (rest) {
      end.button.append(make("b", { textContent: "+" + rest }));
      end.button.setAttribute("aria-label", "Open photo: " + shown.at(-1).caption + ", and see " + rest + " more");
    }
    list.forEach((p) => { if (p.thoughts) root.append(make("p", { textContent: p.thoughts })); });
    for (let i = 0; i < rest; i++) cards.push({ root, button: end.button, img: null });   // seen in the window only
    return cards;
  };
  const wall = (groups, box, more, card, first) => {
    const set = { photos: groups.flat(), cards: [] };
    const roots = groups.map((g, i) => {
      const from = set.cards.length, made = card(g);
      set.cards.push(...made);
      made.forEach((c, n) => { if (c.img) c.button.addEventListener("click", () => open(set, from + n)); });
      made[0].root.hidden = i >= first;
      return made[0].root;
    });
    box.replaceChildren(...roots);
    more.hidden = groups.length <= first;
    more.textContent = `Show all ${set.photos.length} photos`;
    more.addEventListener("click", () => {
      roots.forEach((r) => { r.hidden = false; });
      more.hidden = true; set.cards.find((c) => c.root === roots[first]).button.focus();
    });
  };
  // Photos sharing an album name form one group, told from the first day to the last.
  const fun = [], named = new Map();
  all.filter((p) => p.kind === "fun").forEach((p) => {
    const key = (p.album || "").trim().toLowerCase();
    if (key && named.has(key)) { named.get(key).push(p); return; }
    const group = [p];
    fun.push(group);
    if (key) named.set(key, group);
  });
  fun.forEach((g) => g.sort((a, b) => a.date.localeCompare(b.date)));
  wall(all.filter((p) => p.kind !== "fun").map((p) => [p]), $("#photos"), $("#more"), ([p]) => [workCard(p)], 8);
  wall(fun, $("#stories"), $("#more-fun"), (g) => (g.length > 1 ? album(g) : single(g)), 6);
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
