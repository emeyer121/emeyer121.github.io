// Interactive per-session accuracy chart for the tree shrew object recognition post.
// Data: behavior_sessions.json, one record per shrew x session x trial type, exported from the
// trial-level behavior data with the same trial definitions as the paper's analysis.
(() => {
  const root = document.getElementById("behav-chart");
  if (!root) return;

  const base = "figures/behavior/";
  const svg = root.querySelector("svg");
  const detail = root.querySelector(".bc-detail");
  const legend = root.querySelector(".bc-legend");
  const buttons = [...root.querySelectorAll(".bc-tasks button")];
  const NS = "http://www.w3.org/2000/svg";

  const SHREWS = { "Shrew Se": "#E69F00", "Shrew Do": "#0072B2", "Shrew Ry": "#009E73" };
  const COLS = [
    { type: "trained", label: ["Trained", "images"], short: ["Trained", "images"] },
    { type: "new_rewarded", label: ["New images,", "rewarded"], short: ["New,", "rewarded"] },
    { type: "new_unrewarded", label: ["New images,", "no feedback"], short: ["New, no", "feedback"] },
  ];
  const TARGET = { camel_wrench: "camel", new_camel_wrench: "camel", camel_rhino: "camel" };
  const DISTRACTOR = { camel_wrench: "wrench", new_camel_wrench: "wrench", camel_rhino: "rhino" };

  // Chart geometry: drawn at the container's actual width so text stays readable on phones
  let W = 600;
  const H = 380, M = { l: 56, r: 34, t: 16, b: 56 };
  const Y0 = 0.2, Y1 = 1.0;
  let R = 5;
  const y = v => M.t + (Y1 - v) / (Y1 - Y0) * (H - M.t - M.b);
  const colW = () => (W - M.l - M.r) / COLS.length;
  const colX = i => M.l + colW() * (i + 0.5);

  let data = [];
  let task = "camel_wrench";
  let selected = null;

  const el = (tag, attrs = {}, parent = svg) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    parent.appendChild(e);
    return e;
  };
  const pct = v => Math.round(v * 100) + "%";

  // Simple beeswarm: place each dot at the nearest horizontal offset that doesn't overlap.
  function swarm(points, cx) {
    const placed = [];
    const step = R * 2 + 1;
    [...points].sort((a, b) => a.acc - b.acc).forEach(p => {
      const py = y(p.acc);
      for (let k = 0; k < 40; k++) {
        const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (step * 0.55);
        const px = cx + off;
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
      detail.innerHTML = '<p class="bc-hint">Hover over or tap a dot to see that session. For new images, you\'ll see the exact pair the tree shrew was choosing between.</p>';
      return;
    }
    const kind = { trained: "trained images", new_rewarded: "new images (rewarded)", new_unrewarded: "new images (no feedback)" }[p.type];
    let html = `<p class="bc-stat"><span class="bc-swatch" style="background:${SHREWS[p.shrew]}"></span>
      <strong>${p.shrew}</strong>, session ${p.session}: <strong>${pct(p.acc)}</strong> correct on ${kind}
      <span class="bc-n">(${p.n} trials)</span></p>`;
    if (p.target) {
      html += `<div class="bc-pair">
        <figure><img src="${base}stim/${p.target}" alt="New ${TARGET[p.task]} image"><figcaption>${TARGET[p.task]} (correct choice)</figcaption></figure>
        <figure><img src="${base}stim/${p.distractor}" alt="New ${DISTRACTOR[p.task]} image"><figcaption>${DISTRACTOR[p.task]}</figcaption></figure>
      </div>`;
    } else {
      html += '<p class="bc-hint">Trained-image accuracy averages over the many familiar images shown that session.</p>';
    }
    detail.innerHTML = html;
  }

  function draw() {
    W = Math.max(300, Math.min(600, Math.round(root.clientWidth || 600)));
    const narrow = W < 450;
    R = narrow ? 3.2 : 5;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    // Gridlines and y axis
    for (let v = 0.2; v <= 1.0001; v += 0.2) {
      el("line", { x1: M.l, x2: W - M.r, y1: y(v), y2: y(v), class: "bc-grid" });
      el("text", { x: M.l - 8, y: y(v) + 4, "text-anchor": "end", class: "bc-tick" }).textContent = pct(v);
    }
    const yl = el("text", { x: 10, y: (M.t + H - M.b) / 2, "text-anchor": "middle", class: "bc-axis",
      transform: `rotate(-90 10 ${(M.t + H - M.b) / 2})` });
    yl.textContent = "Accuracy";

    // Chance line
    el("line", { x1: M.l, x2: W - M.r, y1: y(0.5), y2: y(0.5), class: "bc-chance" });
    el("text", { x: W - M.r - 2, y: y(0.5) - 6, "text-anchor": "end", class: "bc-chance-label" }).textContent = "chance (guessing)";

    const rows = data.filter(d => d.task === task);
    COLS.forEach((c, i) => {
      const cx = colX(i);
      (narrow ? c.short : c.label).forEach((t, j) => {
        el("text", { x: cx, y: H - M.b + 22 + j * 16, "text-anchor": "middle", class: "bc-col" }).textContent = t;
      });
      const pts = rows.filter(d => d.type === c.type);
      if (!pts.length) return;

      swarm(pts, cx).forEach(({ x, y: py, p }) => {
        // Invisible larger hit area keeps small dots easy to tap
        const hit = el("circle", { cx: x, cy: py, r: Math.max(R + 2, 6), fill: "transparent", class: "bc-hit" });
        const dot = el("circle", { cx: x, cy: py, r: R, fill: SHREWS[p.shrew], class: "bc-dot", tabindex: 0,
          "aria-label": `${p.shrew}, session ${p.session}, ${pct(p.acc)} correct` });
        if (selected && selected.task === p.task && selected.shrew === p.shrew && selected.session === p.session && selected.type === p.type) {
          dot.classList.add("is-selected");
        }
        const pick = () => { selected = p; showDetail(p); svg.querySelectorAll(".bc-dot").forEach(d => d.classList.remove("is-selected")); dot.classList.add("is-selected"); };
        dot.addEventListener("mouseenter", pick);
        dot.addEventListener("focus", pick);
        dot.addEventListener("click", pick);
        hit.addEventListener("mouseenter", pick);
        hit.addEventListener("click", pick);
      });

      // Column average
      const mean = pts.reduce((s, d) => s + d.acc, 0) / pts.length;
      el("line", { x1: cx - colW() * 0.36, x2: cx + colW() * 0.36, y1: y(mean), y2: y(mean), class: "bc-mean" });
      el("text", { x: cx + colW() * 0.38, y: y(mean) + 4, class: "bc-mean-label" }).textContent = pct(mean);
    });

    // Legend: only the shrews in this task
    const present = Object.keys(SHREWS).filter(s => rows.some(d => d.shrew === s));
    legend.innerHTML = present.map(s => `<span><span class="bc-swatch" style="background:${SHREWS[s]}"></span>${s}</span>`).join("")
      + '<span><span class="bc-mean-key"></span>Average</span>';
  }

  buttons.forEach(b => b.addEventListener("click", () => {
    task = b.dataset.task;
    selected = null;
    buttons.forEach(x => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
    draw();
    showDetail(null);
  }));

  let lastW = 0;
  window.addEventListener("resize", () => {
    if (!data.length || Math.abs(root.clientWidth - lastW) < 20) return;
    lastW = root.clientWidth;
    draw();
  });

  fetch(base + "behavior_sessions.json")
    .then(r => r.json())
    .then(rows => { data = rows; draw(); showDetail(null); })
    .catch(() => { detail.innerHTML = '<p class="bc-hint">The chart could not be loaded.</p>'; });
})();
