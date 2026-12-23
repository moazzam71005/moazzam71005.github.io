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
  i.addEventListener("input", () => w.style.setProperty("--x", i.value + "%"));
  const btns = $$("#scores button");
  btns.forEach((b) => b.addEventListener("click", () => { press(btns, b); $("#score-text").textContent = b.dataset.t; }));
}

/* ---------- gallery ---------- */
{
  const photos = [...(window.PHOTOS || [])].sort((a, b) => b.date.localeCompare(a.date));
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const nice = (d) => { const [y, m, day] = d.split("-"); return [day && +day, m && months[m - 1], y].filter(Boolean).join(" "); };
  const box = $("#photos"), view = $("#viewer");
  let at = 0;
  const show = (n) => {
    at = (n + photos.length) % photos.length;
    const p = photos[at], img = $("#v-img");
    img.src = "gallery/" + p.file; img.alt = p.caption;
    $("#v-cap").textContent = p.caption; $("#v-date").textContent = nice(p.date);
  };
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
    b.addEventListener("click", () => { show(n); view.showModal(); });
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
  $("#v-prev").addEventListener("click", () => show(at - 1));
  $("#v-next").addEventListener("click", () => show(at + 1));
  $("#v-close").addEventListener("click", () => view.close());
  view.addEventListener("click", (e) => { if (e.target === view) view.close(); });
  view.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(at - 1); if (e.key === "ArrowRight") show(at + 1); });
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
