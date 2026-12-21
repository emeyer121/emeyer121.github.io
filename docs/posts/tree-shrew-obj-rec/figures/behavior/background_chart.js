// Interactive background-contrast chart for the tree shrew object recognition post.
// Data: background_pairs.json, one point per camel/wrench pair shown on the same background
// (all shrews pooled), with that background's RMS contrast relative to the highest-contrast one.
(() => {
  const root = document.getElementById("bg-chart");
  if (!root) return;

  const base = "figures/behavior/";
  const svg = root.querySelector("svg");
  const detail = root.querySelector(".bc-detail");
  const NS = "http://www.w3.org/2000/svg";
  const DOT = "#6B2FAE";

  let W = 600, R = 5, data = null, selected = null;
  let H = 360;
  const M = { l: 56, r: 16, t: 16, b: 92 };
  const X0 = 0.38, X1 = 1.04, Y0 = 0.4, Y1 = 1.0;
  const x = v => M.l + (v - X0) / (X1 - X0) * (W - M.l - M.r);
  const y = v => M.t + (Y1 - v) / (Y1 - Y0) * (H - M.t - M.b);
  const pct = v => Math.round(v * 100) + "%";

  const el = (tag, attrs = {}, parent = svg) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    parent.appendChild(e);
    return e;
  };

  // Points sharing a background sit at the same contrast: spread them sideways so none overlap.
  function swarm(points) {
    const placed = [];
    const step = R * 2 + 1;
    [...points].sort((a, b) => a.acc - b.acc).forEach(p => {
      const cx = x(p.contrast), py = y(p.acc);
      for (let k = 0; k < 40; k++) {
        const px = cx + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (step * 0.55);
        if (placed.every(q => (q.x - px) ** 2 + (q.y - py) ** 2 >= step * step)) {
          placed.push({ x: px, y: py, p });
          break;
        }
      }
    });
    return placed;
  }

  function showDetail(p) {
    if (!p) {
      detail.innerHTML = '<p class="bc-hint">Hover over or tap a dot to see the camel and wrench pair on that background.</p>';
      return;
    }
    detail.innerHTML = `<p class="bc-stat"><strong>${pct(p.acc)}</strong> correct on this pair
        <span class="bc-n">(${p.n} trials, all shrews)</span></p>
      <div class="bc-pair">
        <figure><img src="${base}bgstim/${p.target}" alt="Camel on a natural background"><figcaption>camel (correct choice)</figcaption></figure>
        <figure><img src="${base}bgstim/${p.distractor}" alt="Wrench on the same background"><figcaption>wrench</figcaption></figure>
      </div>`;
  }

  function draw() {
    W = Math.max(300, Math.min(600, Math.round(root.clientWidth || 600)));
    const narrow = W < 450;
    R = narrow ? 3.4 : 5;
    M.b = narrow ? 56 : 92;
    H = narrow ? 320 : 360;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    for (let v = 0.4; v <= 1.0001; v += 0.1) {
      el("line", { x1: M.l, x2: W - M.r, y1: y(v), y2: y(v), class: "bc-grid" });
      el("text", { x: M.l - 8, y: y(v) + 4, "text-anchor": "end", class: "bc-tick" }).textContent = pct(v);
    }
    const mid = (M.t + H - M.b) / 2;
    el("text", { x: 10, y: mid, "text-anchor": "middle", class: "bc-axis", transform: `rotate(-90 10 ${mid})` }).textContent = "Accuracy";

    el("line", { x1: M.l, x2: W - M.r, y1: y(0.5), y2: y(0.5), class: "bc-chance" });
    el("text", { x: W - M.r - 2, y: y(0.5) - 6, "text-anchor": "end", class: "bc-chance-label" }).textContent = "chance (guessing)";

    // Background thumbnails along the x axis (one per background), or plain end labels on phones
    const bgs = [...new Map(data.points.map(p => [p.bg, p.contrast])).entries()].sort((a, b) => a[1] - b[1]);
    const thumb = narrow ? 0 : 38;
    if (thumb) {
      bgs.forEach(([bg, c]) => {
        el("image", { href: `${base}bgstim/background_${bg}.jpg`, x: x(c) - thumb / 2, y: H - M.b + 10,
          width: thumb, height: thumb, class: "bc-bgthumb" });
      });
    }
    const ly = H - M.b + (thumb ? thumb + 30 : 22);
    const ey = narrow ? ly + 18 : ly;   // on phones the lower/higher labels go on their own line
    el("text", { x: M.l, y: ey, "text-anchor": "start", class: "bc-tick" }).textContent = "← lower";
    el("text", { x: W - M.r, y: ey, "text-anchor": "end", class: "bc-tick" }).textContent = "higher →";
    el("text", { x: (M.l + W - M.r) / 2, y: ly, "text-anchor": "middle", class: "bc-axis" }).textContent = "Background contrast";

    // Trend line over the data range
    const xs = data.points.map(p => p.contrast);
    const lo = Math.min(...xs) - 0.02, hi = Math.max(...xs) + 0.02;
    const f = v => data.fit.intercept + data.fit.slope * v;
    el("line", { x1: x(lo), x2: x(hi), y1: y(f(lo)), y2: y(f(hi)), class: "bc-fit" });

    swarm(data.points).forEach(({ x: px, y: py, p }) => {
      const hit = el("circle", { cx: px, cy: py, r: Math.max(R + 2, 6), fill: "transparent" });
      const dot = el("circle", { cx: px, cy: py, r: R, fill: DOT, class: "bc-dot", tabindex: 0,
        "aria-label": `${pct(p.acc)} correct, background contrast ${p.contrast.toFixed(2)}` });
      if (selected === p) dot.classList.add("is-selected");
      const pick = () => {
        selected = p;
        showDetail(p);
        svg.querySelectorAll(".bc-dot").forEach(d => d.classList.remove("is-selected"));
        dot.classList.add("is-selected");
      };
      [dot, hit].forEach(t => { t.addEventListener("mouseenter", pick); t.addEventListener("click", pick); });
      dot.addEventListener("focus", pick);
    });
  }

  let lastW = 0;
  window.addEventListener("resize", () => {
    if (!data || Math.abs(root.clientWidth - lastW) < 20) return;
    lastW = root.clientWidth;
    draw();
  });

  fetch(base + "background_pairs.json")
    .then(r => r.json())
    .then(d => { data = d; draw(); showDetail(null); })
    .catch(() => { detail.innerHTML = '<p class="bc-hint">The chart could not be loaded.</p>'; });
})();
