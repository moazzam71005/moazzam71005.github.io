// The add-photos page. It talks straight to GitHub with a key only the owner has.
const REPO = "moazzam71005/moazzam71005.github.io", BRANCH = "main";
const API = "https://api.github.com/repos/" + REPO + "/";
const LIST = "gallery/photos.js", START = "window.PHOTOS = ", KEY = "photo-key";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

let key = localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || "";
let photos = [], drafts = [], busy = false, count = 0, lastKind = "work";
const fresh = {};   // previews of photos GitHub Pages has not put live yet

/* ---------- small helpers ---------- */
const say = (text, bad) => { const s = $("#status"); s.textContent = text; s.classList.toggle("bad", !!bad); };
const nice = (d) => { const [y, m, day] = d.split("-"); return [day && +day, m && MONTHS[m - 1], y].filter(Boolean).join(" "); };
const toText = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
const toB64 = (blob) => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result.split(",")[1]); r.onerror = () => no(r.error);
  r.readAsDataURL(blob);
});

/* ---------- GitHub ---------- */
async function gh(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(API + path, {
      method, cache: "no-store", body: body && JSON.stringify(body),
      headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" },
    });
  } catch { throw new Error("Can’t reach GitHub. Check your internet and try again."); }
  if (res.ok) return res.json();
  const err = new Error(
    res.status === 401 ? "GitHub doesn’t accept this key. It may have expired, so create a new one."
    : res.status === 403 || res.status === 404 ? "This key can’t change your site. Check that it covers moazzam71005.github.io and that Contents is set to Read and write."
    : "GitHub had a problem (" + res.status + "). Nothing was changed. Try again in a minute.");
  err.status = res.status;
  throw err;
}

function parse(text) {
  const at = text.indexOf(START);
  if (at < 0) throw new Error("The photo list on GitHub has an unexpected format, so nothing was changed.");
  try { return { head: text.slice(0, at), list: JSON.parse(text.slice(at + START.length).trim().replace(/;$/, "")) }; }
  catch { throw new Error("The photo list on GitHub has a typing mistake in it. Fix gallery/photos.js, then try again."); }
}
const write = (head, list) => head + START + "[\n" + list.map((p) =>
  "  {" + Object.entries(p).filter(([, v]) => v !== undefined).map(([k, v]) => JSON.stringify(k) + ": " + JSON.stringify(v)).join(", ") + "}").join(",\n") + "\n];\n";

// Reads the newest list, applies one change, and saves everything as a single commit.
async function save(message, change) {
  for (let go = 0; ; go++) {
    const tip = (await gh("git/ref/heads/" + BRANCH)).object.sha;
    const base = await gh("git/commits/" + tip);
    const { head, list } = parse(toText((await gh("contents/" + LIST + "?ref=" + tip)).content));
    const names = (await gh("contents/gallery?ref=" + tip)).map((f) => f.name);
    const { next, files } = change(list, names);
    const text = write(head, next);
    const tree = await gh("git/trees", "POST", { base_tree: base.tree.sha, tree: [
      { path: LIST, mode: "100644", type: "blob", content: text },
      ...files.map((f) => ({ path: "gallery/" + f.name, mode: "100644", type: "blob", sha: f.sha })),
    ] });
    const commit = await gh("git/commits", "POST", { message, tree: tree.sha, parents: [tip] });
    try { await gh("git/refs/heads/" + BRANCH, "PATCH", { sha: commit.sha }); }
    catch (e) { if ((e.status === 409 || e.status === 422) && go < 3) continue; throw e; }
    photos = next;
    return text;
  }
}

// GitHub Pages needs a minute to rebuild. Watch for it so the page can say when it is done.
let watching = 0;
async function untilLive(text, done) {
  const me = ++watching;
  say(done + " It will be on your site in about a minute.");
  for (let i = 0; i < 40 && me === watching; i++) {
    await new Promise((r) => setTimeout(r, 6000));
    try {
      const live = await (await fetch(LIST + "?t=" + Date.now(), { cache: "no-store" })).text();
      if (me === watching && !busy && live.trim() === text.trim()) return say(done + " It’s live on your site.");
    } catch { /* offline for a moment, keep waiting */ }
  }
}

async function work(label, job) {
  if (busy) return;
  busy = true; watching++; say(label);
  document.querySelectorAll("main button, main fieldset, #forget").forEach((b) => { b.disabled = true; });
  let after;
  try { after = await job(); }
  catch (e) { say(e.message, true); }
  busy = false;
  document.querySelectorAll("main button, main fieldset, #forget").forEach((b) => { b.disabled = false; });
  after && after();
}

/* ---------- section, caption, date, album and thoughts ---------- */
const tidy = (t) => t.trim().replace(/\s+/g, " ");
const same = (a, b) => (a || "").toLowerCase() === (b || "").toLowerCase();
function fields({ caption = "", date, kind = "work", thoughts = "", album = "" }) {
  const [y, m, d] = date.split("-"), n = ++count;
  const cap = el("textarea", { id: "cap" + n, rows: 2, maxLength: 200, value: caption });
  cap.addEventListener("input", () => cap.setCustomValidity(""));
  const month = el("select", { id: "mon" + n }, el("option", { value: "", textContent: "No month" }),
    ...MONTHS.map((t, i) => el("option", { value: String(i + 1).padStart(2, "0"), textContent: t })));
  month.value = m || "";
  const year = el("input", { id: "yr" + n, type: "number", min: 1990, max: new Date().getFullYear() + 1, required: true, value: y });
  const radio = (value, text) => {
    const r = el("input", { type: "radio", name: "kind" + n, value, checked: value === kind });
    r.addEventListener("change", () => { lastKind = value; more.hidden = value !== "fun"; });
    return el("label", { className: "tick" }, r, " " + text);
  };
  const say2 = el("textarea", { id: "say" + n, rows: 4, maxLength: 800, value: thoughts });
  const alb = el("input", { id: "alb" + n, type: "text", maxLength: 60, autocomplete: "off", value: album });
  alb.setAttribute("list", "albums");
  const more = el("div", { className: "more", hidden: kind !== "fun" },
    el("label", { htmlFor: alb.id, textContent: "Album (optional). Photos with the same album name are shown together" }), alb, el("label", { htmlFor: say2.id, textContent: "Your thoughts (optional)" }), say2);
  const box = el("fieldset", {},
    el("fieldset", { className: "kind" }, el("legend", { textContent: "Where should it go?" }), radio("work", "Work"), radio("fun", "Just for fun")),
    el("label", { htmlFor: cap.id }, "Caption", el("span", { className: "maybe", textContent: " (optional)" })), cap,
    el("div", { className: "when" },
      el("div", {}, el("label", { htmlFor: month.id, textContent: "Month" }), month),
      el("div", {}, el("label", { htmlFor: year.id, textContent: "Year" }), year)), more);
  const value = () => {
    const ym = year.value + (month.value && "-" + month.value);
    const fun = box.querySelector("input[type=radio]:checked")?.value === "fun";
    return { kind: fun ? "fun" : undefined, album: tidy(alb.value) || undefined, thoughts: say2.value.trim() || undefined, caption: tidy(cap.value) || (fun && tidy(alb.value)) || "", date: d && ym === y + "-" + m ? date : ym };   // keep an exact day if it was there
  };
  return { box, cap, value };
}
const ready = (f) => { f.cap.setCustomValidity(f.value().caption ? "" : "Write a caption"); return f.cap.reportValidity(); };

/* ---------- new photos ---------- */
async function load(blob) {
  const url = URL.createObjectURL(blob), img = new Image();
  try { img.src = url; await img.decode(); return img; }
  finally { URL.revokeObjectURL(url); }
}
// HEIC files say so in their first bytes, whatever the file is called.
const isHeic = async (file) => /^ftyp(hei|hev|mif|msf)/.test(new TextDecoder("latin1").decode(await file.slice(4, 12).arrayBuffer()));

async function shrink(file) {
  let img;
  try { img = await load(file); }   // iPhones and Macs open HEIC themselves
  catch {
    if (!await isHeic(file)) throw new Error(file.name + " couldn’t be opened. It may be damaged, or not a photo.");
    say("Converting " + file.name + " from HEIC. This can take a few seconds…");
    let heicTo;
    try { ({ heicTo } = await import("./vendor/heic-to.js")); }   // large, so only fetched when a HEIC photo needs it
    catch { throw new Error("The HEIC converter didn’t load. Check your internet and try " + file.name + " again."); }
    try { img = await load(await heicTo({ blob: file, type: "image/jpeg", quality: 0.95 })); }
    catch { throw new Error(file.name + " is a HEIC photo that couldn’t be read. Save it as JPG and try again."); }
  }
  const s = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = el("canvas", { width: Math.max(1, Math.round(img.naturalWidth * s)), height: Math.max(1, Math.round(img.naturalHeight * s)) });
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));   // redrawn, so no location or camera data
  if (!blob) throw new Error(file.name + " is too large for this browser.");
  return { blob, w: c.width, h: c.height };
}

// Several photos at once can become one album, with a single name, date and note.
let group = null;
function together() {
  const on = $("#as-album").checked && drafts.length > 0;
  $("#together").hidden = drafts.length < 2 && !on;
  $("#album-box").hidden = !on;
  $("#drafts-form").classList.toggle("as-album", on);
  if (on && !group) {
    const g = fields({ kind: "fun", date: drafts[0].value().date });
    const name = g.box.querySelector("[id^=alb]"), n = ++count;
    g.name = name; name.id = "name" + n;
    name.addEventListener("input", () => name.setCustomValidity(""));
    g.box.replaceChildren(el("label", { htmlFor: name.id, textContent: "Album name" }), name, g.box.querySelector(".when"),
      ...g.box.querySelectorAll(".more > :nth-last-child(-n+2)"));
    group = g; $("#album-box").replaceChildren(g.box);
  }
  // fields the album fills in must not block publishing
  drafts.forEach((d) => d.box.querySelectorAll(".kind input, .when input, .when select, .more input, .more textarea").forEach((f) => { f.disabled = on; }));
  return on;
}
$("#as-album").addEventListener("change", () => { together(); countUp(); if (!$("#album-box").hidden) group.name.focus(); });

function countUp() {
  if (!drafts.length) { $("#as-album").checked = false; group = null; $("#album-box").replaceChildren(); }
  const album = together();
  $("#drafts-form").hidden = !drafts.length;
  $("#publish").textContent = drafts.length > 1 ? "Publish " + (album ? "album of " : "") + drafts.length + " photos" : "Publish photo";
}

async function choose(files) {
  if (busy) return;
  const bad = [];
  watching++; say("Preparing your photos…");
  for (const file of files) {
    try {
      const pic = await shrink(file), taken = new Date(file.lastModified || Date.now());
      const f = fields({ kind: lastKind, date: taken.getFullYear() + "-" + String(taken.getMonth() + 1).padStart(2, "0") });
      const d = { ...pic, ...f, url: URL.createObjectURL(pic.blob) };
      const drop = el("button", { type: "button", className: "btn", textContent: "Leave out" });
      d.li = el("li", {}, el("img", { src: d.url, alt: "Preview of " + file.name }), el("div", {}, f.box, el("div", { className: "actions" }, drop)));
      drop.addEventListener("click", () => { drafts = drafts.filter((x) => x !== d); d.li.remove(); URL.revokeObjectURL(d.url); countUp(); });
      drafts.push(d); $("#drafts").append(d.li); countUp();
    } catch (e) { bad.push(e.message); }
  }
  bad.length ? say(bad.join(" "), true) : say("");
  if (drafts.length === 1) drafts[0].cap.focus();
}

$("#files").addEventListener("change", (e) => { const f = [...e.target.files]; e.target.value = ""; choose(f); });
const drop = $("#drop");
["dragover", "dragleave", "drop"].forEach((t) => window.addEventListener(t, (e) => {
  e.preventDefault();
  drop.classList.toggle("over", t === "dragover");
  if (t === "drop" && key && !$("#work").hidden && e.dataTransfer.files.length) choose([...e.dataTransfer.files]);
}));

$("#drafts-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const album = together() && { name: tidy(group.name.value), ...(({ date, thoughts }) => ({ date, thoughts }))(group.value()) };
  if (album) {
    group.name.setCustomValidity(album.name ? "" : "Give the album a name");
    if (!group.name.reportValidity()) return;
  } else if (!drafts.every(ready)) return;
  const n = drafts.length, s = n > 1 ? "s" : "";
  work("Publishing…", async () => {
    for (const d of drafts) d.sha = d.sha || (await gh("git/blobs", "POST", { content: await toB64(d.blob), encoding: "base64" })).sha;
    const text = await save("Add " + n + " gallery photo" + s, (list, names) => {
      const used = new Set([...names, ...list.map((p) => p.file)]), added = [];
      for (const d of drafts) {
        let { caption, ...rest } = d.value();
        if (album) {
          rest = { kind: "fun", album: album.name, thoughts: added.length ? undefined : album.thoughts, date: album.date };
          caption = tidy(d.cap.value) || album.name;
        }
        const mates = list.filter((p) => p.kind === "fun" && p.album && same(p.album, rest.album));
        if (rest.kind === "fun" && mates.length) { if (same(caption, rest.album)) caption = mates[0].album; rest.album = mates[0].album; }   // keep one spelling
        const stem = caption.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-|-$/g, "") || "photo";
        let name = stem + ".jpg";
        for (let i = 2; used.has(name); i++) name = stem + "-" + i + ".jpg";
        used.add(name); d.name = name;
        added.push({ file: name, ...rest, caption, w: d.w, h: d.h });
      }
      // Photos joining an album go after the ones already in it, so its first photo stays first.
      let next = [...list];
      const news = [];
      for (const p of added) {
        const i = p.kind === "fun" && p.album ? next.findLastIndex((x) => x.kind === "fun" && same(x.album, p.album)) : -1;
        if (i < 0) news.push(p); else next.splice(i + 1, 0, p);
      }
      next = [...news, ...next];
      return { next, files: drafts.map((d) => ({ name: d.name, sha: d.sha })) };
    });
    drafts.forEach((d) => { fresh[d.name] = d.url; d.li.remove(); });
    drafts = []; countUp(); showPhotos();
    return () => untilLive(text, n > 1 ? n + " photos published." : "Photo published.");
  });
});

/* ---------- photos already on the site ---------- */
// Taking a photo out of an album must not lose what was written about the trip.
function without(list, file) {
  const gone = list.find((x) => x.file === file), rest = list.filter((x) => x.file !== file);
  if (gone?.kind !== "fun" || !gone.album || !gone.thoughts) return rest;
  const i = rest.findIndex((x) => x.kind === "fun" && same(x.album, gone.album));
  return rest.map((x, n) => (n === i ? { ...x, thoughts: [gone.thoughts, x.thoughts].filter(Boolean).join("\n\n") } : x));
}
function showPhotos() {
  $("#albums").replaceChildren(...[...new Set(photos.filter((p) => p.kind === "fun" && p.album).map((p) => p.album))].map((a) => el("option", { value: a })));
  const box = $("#photos");
  box.replaceChildren(...[...photos].sort((a, b) => b.date.localeCompare(a.date)).map((p) => {
    const side = el("div"), li = el("li", {}, el("img", { src: fresh[p.file] || "gallery/" + encodeURIComponent(p.file), alt: "", loading: "lazy" }), side);
    const button = (t, fn, main) => { const b = el("button", { type: "button", className: "btn" + (main ? " btn-main" : ""), textContent: t }); b.addEventListener("click", fn); return b; };
    const plain = () => side.replaceChildren(el("p", { textContent: p.caption }), el("time", { textContent: nice(p.date) + (p.kind === "fun" ? (p.album ? ", in " + p.album : ", just for fun") : "") }),
      el("div", { className: "actions" }, button("Edit", edit), button("Remove", ask)));
    const edit = () => {
      const f = fields(p);
      const form = el("form", {}, f.box, el("div", { className: "actions" }, el("button", { type: "submit", className: "btn btn-main", textContent: "Save changes" }), button("Cancel", plain)));
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (ready(f)) work("Saving…", async () => {
          const text = await save("Update a gallery photo", (list) => ({ next: list.map((x) => x.file === p.file ? { ...x, ...f.value() } : x), files: [] }));
          showPhotos();
          return () => untilLive(text, "Changes saved.");
        });
      });
      side.replaceChildren(form); f.cap.focus();
    };
    const ask = () => {
      const no = button("Keep it", plain);
      side.replaceChildren(el("p", { textContent: "Remove this photo from your site? Old copies stay in the repository’s history on GitHub." }),
        el("div", { className: "actions" }, button("Remove photo", () => work("Removing…", async () => {
          const text = await save("Remove a gallery photo", (list, names) => ({ next: without(list, p.file), files: names.includes(p.file) ? [{ name: p.file, sha: null }] : [] }));
          showPhotos();
          return () => untilLive(text, "Photo removed.");
        })), no));
      no.focus();
    };
    plain();
    return li;
  }));
  $("#existing").hidden = !photos.length;
}

/* ---------- connecting ---------- */
function screen(on) {
  $("#connect").hidden = on; $("#work").hidden = !on; $("#forget").hidden = !on;
  if (!on) $("#existing").hidden = true;
}
function forget() { key = ""; localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); }
async function open() {
  photos = parse(toText((await gh("contents/" + LIST + "?ref=" + BRANCH)).content)).list;
  screen(true); showPhotos(); say("");
}

$("#key-form").addEventListener("submit", (e) => {
  e.preventDefault();
  key = $("#key").value.trim();
  work("Checking the key…", async () => {
    try {
      await gh("git/blobs", "POST", { content: "ok", encoding: "utf-8" });   // proves the key may write, changes nothing on the site
      await open();
    } catch (err) { key = ""; throw err; }
    ($("#keep").checked ? localStorage : sessionStorage).setItem(KEY, key);
    $("#key").value = "";
  });
});
$("#forget").addEventListener("click", () => {
  forget(); watching++;
  drafts.forEach((d) => d.li.remove()); drafts = []; countUp(); screen(false);
  say("This device is disconnected. To cancel the key itself, delete it in your GitHub settings.");
});
window.addEventListener("beforeunload", (e) => { if (drafts.length || busy) e.preventDefault(); });

screen(false);
if (key) work("Opening your gallery…", async () => {
  try { await open(); } catch (e) { if (e.status === 401) forget(); else screen(true); throw e; }
});
