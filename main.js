const $ = (s) => document.querySelector(s);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- hero: role line ---------- */
{
  const roles = ["Software engineer", "AI researcher", "Agent builder"];
  const el = $("#role");
  let i = 0;
  if (!still) setInterval(() => {
    el.className = "out";
    setTimeout(() => {
      i = (i + 1) % roles.length;
      el.textContent = roles[i];
      el.className = "in";
      el.offsetWidth; // restart the transition from below
      el.className = "";
    }, 300);
  }, 2800);
}

/* ---------- hero: dot field behind the portrait ---------- */
{
  const c = $("#dots"), g = c.getContext("2d");
  let w = 0, h = 0, px = -999, py = -999, seen = true, raf = 0;
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    w = c.clientWidth; h = c.clientHeight;
    c.width = w * d; c.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    draw(0);
  };
  const draw = (t) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,.75)";
    const step = 20;
    for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) {
      const wave = Math.sin(x * .018 + y * .026 - t * .0014) * .5 + .5;
      const near = Math.max(0, 1 - Math.hypot(x - px, y - py) / 120);
      g.beginPath();
      g.arc(x, y, .7 + wave * wave * 2.6 + near * 5, 0, 7);
      g.fill();
    }
  };
  const loop = (t) => { draw(t); raf = seen ? requestAnimationFrame(loop) : 0; };
  new ResizeObserver(size).observe(c);
  if (!still) {
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !raf) raf = requestAnimationFrame(loop); }).observe(c);
    c.parentElement.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; });
    c.parentElement.addEventListener("pointerleave", () => { px = py = -999; });
  }
}

/* ---------- CineScout demo: a simulated scan ----------
   Coordinates run from -1 to 1. Dark bands sit where the local field plus the
   chosen frequency offset hits a null, the way bSSFP banding behaves.        */
{
  const N = 13, S = 240;
  const cv = $("#scan"), out = cv.getContext("2d");
  const small = document.createElement("canvas"); small.width = small.height = S;
  const sg = small.getContext("2d"), px = sg.createImageData(S, S);
  const range = $("#offset"), bars = $("#bars"), result = $("#result"), check = $("#check");
  bars.innerHTML = "<i></i>".repeat(N);

  let scan, scores, best, done = false, touched = false;
  const inside = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  const isMuscle = (x, y) => { const d = Math.hypot(x - scan.hx, y - scan.hy); return d > .2 && d < .335; };

  const tissue = (x, y) => {
    if (inside(x, y, 0, .02, .95, .8) > 1) return .02;                    // outside the body
    let v = inside(x, y, 0, .02, .88, .73) > 1 ? .78 : .4;                // skin fat, then soft tissue
    if (inside(x, y, -.5, -.1, .3, .46) < 1 || inside(x, y, .58, -.02, .24, .46) < 1) v = .09; // lungs
    if (inside(x, y, 0, .62, .13, .11) < 1) v = .55;                      // spine
    if (inside(x, y, scan.hx - .3, scan.hy - .03, .22, .31) < 1) v = .84; // right ventricle
    const d = Math.hypot(x - scan.hx, y - scan.hy);
    if (d < .335) v = .44;                                                // heart muscle
    if (d < .2) v = .92;                                                  // blood
    if (Math.hypot(x - scan.hx - .08, y - scan.hy + .07) < .035 || Math.hypot(x - scan.hx + .06, y - scan.hy - .1) < .035) v = .46;
    return v;
  };
  const band = (x, y, k) => {
    const f = scan.gx * x + scan.gy * y + scan.q * (x * x - y * y) + scan.p + (k - 1) * scan.step;
    const d = Math.abs(f - Math.floor(f) - .5);                           // distance to the null
    return 1 - .93 * Math.exp(-((d / .085) ** 2));
  };
  const evenness = (k) => {                                               // 1 - standard deviation / mean, inside the muscle
    let n = 0, a = 0, b = 0;
    for (let y = -.6; y < .8; y += .02) for (let x = -.6; x < .8; x += .02) if (isMuscle(x, y)) {
      const v = band(x, y, k); n++; a += v; b += v * v;
    }
    a /= n; return Math.max(0, 1 - Math.sqrt(Math.max(0, b / n - a * a)) / a);
  };

  const newScan = () => {
    const r = Math.random;
    for (let tries = 0; tries < 60; tries++) {
      const turn = (r() - .5) * 1.5, g = .72 + r() * .2;
      scan = { hx: .1 + r() * .06, hy: .03 + r() * .06, gx: g * Math.cos(turn), gy: g * Math.sin(turn), q: (r() - .5) * .3, p: r(), step: .068 };
      scores = Array.from({ length: N }, (_, i) => evenness(i + 1));
      best = scores.indexOf(Math.max(...scores)) + 1;
      if (best > 3 && best < 12 && scores[0] < .75 && scores[best - 1] > .88) break; // start on a visibly bad image
    }
    scan.grain = Float32Array.from({ length: S * S }, () => (r() + r() + r() - 1.5) * .07);
    scan.base = new Float32Array(S * S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) scan.base[j * S + i] = tissue(i / S * 2 - 1, j / S * 2 - 1);
    done = false;
    bars.querySelectorAll("i").forEach((b) => { b.className = ""; b.style.transform = ""; });
    result.textContent = ""; check.hidden = false;
    range.value = 1; show();
  };

  const show = () => {
    const k = +range.value;
    for (let j = 0, n = 0; j < S; j++) for (let i = 0; i < S; i++, n++) {
      const v = 255 * Math.max(0, scan.base[n] * band(i / S * 2 - 1, j / S * 2 - 1, k) + scan.grain[n]);
      px.data[n * 4] = px.data[n * 4 + 1] = px.data[n * 4 + 2] = v; px.data[n * 4 + 3] = 255;
    }
    sg.putImageData(px, 0, 0);
    out.imageSmoothingQuality = "high";
    out.drawImage(small, 0, 0, cv.width, cv.height);
    if (done && k === best) {
      out.strokeStyle = "#ff5b2e"; out.lineWidth = 4;
      out.beginPath(); out.arc((scan.hx + 1) / 2 * cv.width, (scan.hy + 1) / 2 * cv.height, .37 / 2 * cv.width, 0, 7); out.stroke();
    }
    $("#scan-no").textContent = "Image " + k;
    range.setAttribute("aria-valuetext", "Image " + k + " of 13");
    bars.querySelectorAll("i").forEach((b, i) => b.classList.toggle("on", i + 1 === k));
  };

  range.addEventListener("input", () => { touched = true; show(); });
  range.addEventListener("pointerdown", () => { touched = true; });
  $("#again").addEventListener("click", () => { touched = true; newScan(); });
  check.addEventListener("click", () => {
    touched = true; done = true; check.hidden = true;
    const k = +range.value, off = Math.abs(k - best), lo = Math.min(...scores), hi = Math.max(...scores);
    bars.querySelectorAll("i").forEach((b, i) => {
      b.style.transform = `scaleY(${.08 + .92 * (scores[i] - lo) / (hi - lo)})`;
      b.classList.toggle("best", i + 1 === best);
    });
    result.textContent = off === 0 ? `Image ${best}. You match the measurement exactly.`
      : off === 1 ? `So close. The measurement prefers image ${best}, one away from yours.`
      : `The measurement prefers image ${best}. Yours was ${off} images away. Slide there to compare.`;
    show();
  });
  newScan();

  // One sweep when the demo first comes into view, to show that the bands move.
  if (!still) new IntersectionObserver(([e], ob) => {
    if (!e.isIntersecting) return;
    ob.disconnect();
    let k = 1;
    const id = setInterval(() => {
      if (touched) return clearInterval(id);
      k++; range.value = k <= N ? k : 2 * N - k; show();
      if (k >= 2 * N - 1) clearInterval(id);
    }, 110);
  }, { threshold: .6 }).observe(cv);
}

/* ---------- paper: compare slider and scores ---------- */
{
  const w = $("#wipe"), i = w.querySelector("input");
  const set = () => w.style.setProperty("--x", i.value + "%");
  i.addEventListener("input", set); set();
  const btns = [...document.querySelectorAll("#scores button")];
  btns.forEach((b) => b.addEventListener("click", () => {
    btns.forEach((o) => o.setAttribute("aria-pressed", o === b));
    $("#score-text").textContent = b.dataset.t;
  }));
}

/* ---------- contact ---------- */
$("#copy").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText("m.moazzamimran@gmail.com"); b.textContent = "Copied"; }
  catch { b.textContent = "Select the address to copy"; }
  setTimeout(() => { b.textContent = "Copy address"; }, 2000);
});
