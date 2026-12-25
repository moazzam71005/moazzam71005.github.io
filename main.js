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

/* ---------- name: Muhammad and Imran slide out from behind Moazzam, then back ---------- */
{
  const name = $(".nav-name"), wide = matchMedia("(min-width: 1000px)");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let timer;
  const size = () => $$(".side", name).forEach((s) => s.style.setProperty("--w", s.firstElementChild.getBoundingClientRect().width + "px"));
  const show = (hold = 5000) => {
    if (!wide.matches) return;
    size();
    name.classList.add("full");
    clearTimeout(timer);
    if (!still.matches && hold) timer = setTimeout(() => name.classList.remove("full"), hold);
  };
  document.fonts.ready.then(() => { timer = setTimeout(show, still.matches ? 0 : 1800); });
  name.addEventListener("pointerenter", () => show(0));
  name.addEventListener("pointerleave", () => show(1200));
  name.addEventListener("focus", () => show());
  wide.addEventListener("change", () => (wide.matches ? show() : name.classList.remove("full")));
  // Play it again when the reader comes back to the top.
  let away = false;
  addEventListener("scroll", () => {
    if (scrollY > innerHeight) away = true;
    else if (away && scrollY < 80) { away = false; show(); }
  }, { passive: true });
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
  // Fun photos: a journal page per album, its photos spread out like cards.
  // Each spot is [across %, down %, tilt], picked by how many photos are on the page.
  const SPOTS = [
    [[50, 50, -2]],
    [[29, 48, -5], [70, 53, 4]],
    [[22, 53, -7], [50, 46, 2], [78, 54, 6]],
    [[18, 54, -8], [39, 45, -2], [61, 55, 3], [82, 47, 7]],
    [[20, 46, -8], [34, 57, -3], [51, 44, 2], [67, 57, -2], [83, 47, 8]],
  ];
  const album = (list) => {
    const root = make("article", { className: "story taped" }), spread = make("div", { className: "spread" });
    const shown = list.slice(0, SPOTS.length), rest = list.length - shown.length;
    const cards = shown.map((p, i) => {
      const [x, y, tilt] = SPOTS[shown.length - 1][i], button = make("button", { type: "button" });
      // Every print covers about the same area, whatever its shape.
      const img = picture(p, (r) => button.style.setProperty("--w", Math.min(56, [50, 44, 38, 36, 35][shown.length - 1] * Math.sqrt(r)) + "%"));
      button.setAttribute("aria-label", "Open photo: " + p.caption);
      button.style.left = x + "%"; button.style.top = y + "%"; button.style.setProperty("--tilt", tilt + "deg");
      button.append(img); spread.append(button);
      return { root, button, img };
    });
    const end = cards.at(-1), first = nice(list[0].date), final = list.at(-1).date;
    const last = final.startsWith(list[0].date) ? first : nice(final);   // "2026" already covers "February 2026"
    if (rest) {
      end.button.append(make("b", { textContent: "+" + rest }));
      end.button.setAttribute("aria-label", "Open photo: " + shown.at(-1).caption + ", and see " + rest + " more");
    }
    root.append(spread, make("h3", { textContent: (list.length > 1 && list[0].album) || list[0].caption }),
      make("time", { textContent: (first === last ? first : first + " to " + last) + (list.length > 1 ? ", " + list.length + " photos" : "") }));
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
  wall(fun, $("#stories"), $("#more-fun"), album, 6);

  // Unsupervised stays a closed pile until someone takes the dare, then the photos scatter to their pages.
  const gate = $("#gate"), stories = $("#stories"), moreFun = $("#more-fun"), hasMore = !moreFun.hidden;
  moreFun.hidden = true;
  $("#pile").append(...fun.slice(0, 5).map((g) => picture(g[0])));
  const prints = () => $$(".story:not([hidden]) .spread img", stories);
  const fetchAll = () => prints().forEach((img) => { img.loading = "eager"; });
  ["pointerenter", "focus"].forEach((t) => gate.addEventListener(t, fetchAll, { once: true }));   // a head start
  gate.addEventListener("click", async () => {
    if (gate.disabled) return;
    gate.disabled = true; fetchAll();
    await Promise.race([Promise.allSettled(prints().map((img) => img.decode())), new Promise((r) => setTimeout(r, 600))]);
    const p = $("#pile").getBoundingClientRect(), x = p.left + p.width / 2, y = p.top + p.height / 2;
    gate.hidden = true; stories.hidden = false; moreFun.hidden = !hasMore;
    stories.focus({ preventScroll: true });
    if (calm.matches) return;
    const spots = prints().map((img) => {
      const b = img.parentNode, r = b.getBoundingClientRect();
      return [b, x - r.left - r.width / 2, y - r.top - r.height / 2];
    });
    spots.forEach(([b, dx, dy], i) => b.animate(
      [{ transform: `translate(${dx}px, ${dy}px) rotate(${(i % 5 - 2) * 9}deg) scale(.7)` }, { transform: "none" }],
      { duration: 650, delay: i * 25, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "backwards" }));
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
