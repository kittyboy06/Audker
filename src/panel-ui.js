// Interfaz: panel en Shadow DOM que se abre con el botón de la extensión.
// Tres pestañas, cada una con su formulario: video con su sonido, imagen + audio, y video o GIF + otro audio.
// Sin innerHTML (WhatsApp Web usa Trusted Types): todo el DOM se crea con createElement.
(() => {
  const WAAS = (window.WAAS = window.WAAS || {});
  const log = (lvl, ev, data) => WAAS.log(lvl, ev, data);
  const FRAME = 1 / 30;     // paso del ajuste fino
  const MIN_LEN = 0.3;      // duración mínima de un tramo
  const DEFAULT_LEN = 10;   // tramo inicial al abrir un archivo

  const CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; font-family: system-ui, "Segoe UI", Roboto, sans-serif; }
  .overlay { position: fixed; inset: 0; z-index: 2147483001; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(6, 12, 16, .62); backdrop-filter: blur(4px); }
  .panel { --bg:#eef5f0; --sidebar:#e2ede6; --fg:#0f1f17; --muted:#4b6356; --card:#ffffff; --line:#c7d9ce; --accent:#16a34a; --accent-soft:rgba(22,163,74,.14); --accent-fg:#ffffff;
           --ok:#16a34a; --ok-bg:rgba(22,163,74,.16); --warn:#b45309; --warn-bg:rgba(245,158,11,.2); --no:#64748b; --err:#dc2626;
           width: min(840px, calc(100vw - 32px)); height: min(640px, calc(100vh - 32px)); display: grid; grid-template-columns: 224px 1fr; overflow: hidden;
           background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 18px; box-shadow: 0 24px 60px rgba(0,0,0,.45); font-size: 14px; }
  .panel.dark { --bg:#0c1216; --sidebar:#111a20; --fg:#e6f0eb; --muted:#849aa6; --card:#172229; --line:#24343f; --accent:#22c55e; --accent-soft:rgba(34,197,94,.16); --accent-fg:#052e16;
                --ok-bg:rgba(34,197,94,.2); --warn:#f59e0b; --warn-bg:rgba(245,158,11,.2); --err:#f87171; }
  .sidebar { background: var(--sidebar); border-right: 1px solid var(--line); padding: 16px 14px; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; }
  .brand h2 { margin: 0; font-size: 20px; letter-spacing: -.02em; color: var(--accent); }
  .brand .muted { margin-top: 3px; font-size: 11px; line-height: 1.35; }
  .tabs { display: flex; flex-direction: column; gap: 4px; }
  .tabs button { text-align: left; border: 1px solid transparent; background: transparent; color: var(--muted); padding: 9px 11px; font-size: 13px; font-weight: 600; border-radius: 10px; transition: background .15s, color .15s; }
  .tabs button:hover:not(:disabled) { background: var(--accent-soft); color: var(--fg); }
  .tabs button.on { background: var(--accent); color: var(--accent-fg); }
  .stepper { display: flex; flex-direction: column; gap: 4px; border-top: 1px solid var(--line); padding-top: 12px; }
  .stepper button { display: flex; align-items: center; gap: 8px; border: none; background: transparent; color: var(--muted); padding: 6px 8px; border-radius: 8px; font-size: 12.5px; text-align: left; }
  .stepper button.cur { background: var(--card); color: var(--fg); font-weight: 600; border: 1px solid var(--line); }
  .stepper button .dot { width: 20px; height: 20px; border-radius: 6px; background: var(--line); color: var(--fg); display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; flex: none; }
  .stepper button.cur .dot { background: var(--accent); color: var(--accent-fg); }
  .sb-tools { margin-top: auto; border-top: 1px solid var(--line); padding-top: 10px; }
  .workspace { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .ws-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 14px 20px 12px; border-bottom: 1px solid var(--line); background: var(--card); }
  .ws-head h3 { margin: 0; font-size: 16px; }
  .ws-head .tabdesc { margin: 3px 0 0; }
  .ws-body { flex: 1; overflow-y: auto; padding: 16px 20px; }
  .ws-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--line); background: var(--card); }
  @media (max-width: 680px) {
    .panel { grid-template-columns: 1fr; grid-template-rows: auto 1fr; height: min(92vh, 720px); }
    .sidebar { border-right: none; border-bottom: 1px solid var(--line); padding: 12px 14px; gap: 8px; }
    .tabs { flex-direction: row; flex-wrap: wrap; }
    .stepper, .sb-tools { display: none; }
  }
  .muted { color: var(--muted); font-size: 12px; }
  .note { color: var(--warn); font-size: 12.5px; }
  section { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 16px 18px; }
  section.off { opacity: .45; pointer-events: none; }
  section > h3 { margin: 0 0 12px; font-size: 14.5px; display: flex; align-items: center; gap: 8px; }
  section > h3 .n { display: inline-flex; width: 22px; height: 22px; border-radius: 6px; background: var(--accent); color: var(--accent-fg); align-items: center; justify-content: center; font-size: 12px; }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 6px 0; }
  .grow { flex: 1; }
  button { font: inherit; cursor: pointer; }
  button:disabled { opacity: .45; cursor: default; }
  .act { padding: 8px 16px; border-radius: 10px; border: none; background: var(--accent); color: var(--accent-fg); font-weight: 600; }
  .sec { padding: 5px 11px; border-radius: 8px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); font-size: 12.5px; }
  .icon { width: 28px; padding: 4px 0; text-align: center; }
  .close { background: none; border: none; font-size: 22px; color: var(--muted); line-height: 1; padding: 2px 6px; border-radius: 8px; }
  .close:hover { background: var(--accent-soft); color: var(--fg); }
  input[type=text] { width: 200px; padding: 5px 9px; border-radius: 8px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); font: inherit; }
  .meta { display: grid; grid-template-columns: auto 1fr; gap: 6px 10px; align-items: center; margin: 4px 0 10px; }
  input[type=number] { width: 78px; padding: 4px 6px; border-radius: 8px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); font: inherit; }
  select { padding: 5px 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); font: inherit; max-width: 100%; }
  label.chk { display: flex; gap: 8px; align-items: flex-start; margin: 6px 0; }
  video { display: block; width: 100%; max-height: 250px; background: #000; border-radius: 10px; }
  .vstage { position: relative; background: #000; border-radius: 10px; overflow: hidden; }
  .crop-layer { position: absolute; pointer-events: none; overflow: hidden; }
  .crop-box { position: absolute; border: 2px solid var(--accent); box-shadow: 0 0 0 9999px rgba(0,0,0,.55); cursor: move; pointer-events: auto; touch-action: none; }
  .crop-h { position: absolute; width: 10px; height: 10px; background: var(--accent); border: 1.5px solid #fff; border-radius: 2px; margin: -5px 0 0 -5px; }
  .thumb { width: 140px; height: 140px; object-fit: contain; border-radius: 10px; background: repeating-conic-gradient(#bbb 0 25%, #eee 0 50%) 50% / 18px 18px; }
  .track { position: relative; height: 34px; margin: 12px 8px 6px; background: var(--line); border-radius: 8px; cursor: pointer; touch-action: none; user-select: none; }
  .track.audio { height: 48px; }
  .track canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .track .sel { position: absolute; top: 0; bottom: 0; background: var(--accent-soft); border-top: 2px solid var(--accent); border-bottom: 2px solid var(--accent); pointer-events: none; }
  .track .handle { position: absolute; top: -5px; bottom: -5px; width: 14px; margin-left: -7px; background: var(--accent); border-radius: 4px; cursor: ew-resize; }
  .track .handle::after { content: ""; position: absolute; left: 4px; top: 10px; bottom: 10px; width: 4px; border-left: 1px solid rgba(255,255,255,.8); border-right: 1px solid rgba(255,255,255,.8); }
  .track .ph { position: absolute; top: -8px; bottom: -8px; width: 2px; margin-left: -1px; background: var(--fg); pointer-events: none; }
  .times { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); margin: 0 8px; }
  .trim { display: grid; grid-template-columns: auto auto 1fr; gap: 6px 10px; align-items: center; }
  .seg { display: inline-flex; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
  .seg button { border: none; padding: 5px 12px; background: var(--bg); color: var(--fg); font-size: 12.5px; }
  .seg button.on { background: var(--accent); color: var(--accent-fg); }
  .summary { background: var(--bg); border-radius: 8px; padding: 8px 10px; margin: 6px 0; font-size: 13px; }
  table.grid { border-collapse: separate; border-spacing: 3px; margin: 8px 0; font-size: 11.5px; }
  table.grid th { color: var(--muted); font-weight: 600; padding: 2px 4px; text-align: center; }
  table.grid th.side { text-align: right; }
  table.grid td button { width: 52px; padding: 5px 0; border-radius: 6px; border: 1px solid transparent; font-size: 11.5px; background: transparent; color: var(--no); }
  table.grid td button.ok { background: var(--ok-bg); color: var(--fg); }
  table.grid td button.baja { background: var(--warn-bg); color: var(--fg); }
  table.grid td button.no, table.grid td button.fuera { cursor: default; opacity: .6; }
  table.grid td button.sel { border-color: var(--fg); font-weight: 700; }
  .legend { display: flex; gap: 12px; flex-wrap: wrap; font-size: 11.5px; color: var(--muted); }
  .legend i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; vertical-align: -2px; margin-right: 4px; }
  .stale { color: var(--warn); font-size: 12.5px; font-weight: 600; }
  .bar { height: 6px; background: var(--line); border-radius: 3px; overflow: hidden; margin-top: 8px; }
  .bar > div { height: 100%; width: 0; background: var(--accent); transition: width .2s; }
  .status { font-size: 13px; margin: 6px 0 0; min-height: 18px; }
  .status.err { color: var(--err); font-weight: 600; }
  .result { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; margin-top: 10px; }
  details { margin-top: 4px; }
  summary { cursor: pointer; color: var(--muted); font-size: 12px; }
  .logbox { max-height: 120px; overflow: auto; font: 10.5px/1.35 ui-monospace, Consolas, monospace; background: var(--card); border: 1px solid var(--line); padding: 6px; border-radius: 8px; white-space: pre-wrap; margin-top: 6px; }
  .logbox .e { color: var(--err); } .logbox .w { color: var(--warn); }
  `;

  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k === "class") el.className = v;
        else if (k === "style") el.style.cssText = v;
        else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
        else if (k in el) el[k] = v;
        else el.setAttribute(k, v);
      }
    }
    for (const c of children.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }

  function attachStyles(root) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      root.adoptedStyleSheets = [sheet];
    } catch (e) {
      log("warn", "ui:estilos-fallback", e);
      root.append(h("style", { textContent: CSS }));
    }
  }

  function download(blob, name) {
    const a = h("a", { href: URL.createObjectURL(blob), download: name });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  async function saveLog() {
    const stored = await WAAS.getStoredLog();
    const entries = stored && stored.length ? stored : WAAS.entries;
    const content = JSON.stringify({ exported: new Date().toISOString(), version: WAAS.VERSION, ua: navigator.userAgent, entries }, null, 1);
    const blob = new Blob([content], { type: "application/json" });
    const name = "audker-log-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + ".json";
    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: "JSON Log", accept: { "application/json": [".json"] } }] });
        const w = await handle.createWritable();
        await w.write(blob);
        await w.close();
        log("info", "registro:guardado", { nombre: handle.name, entradas: entries.length });
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return;
        log("warn", "registro:selector-fallo", e);
      }
    }
    download(blob, name);
    log("info", "registro:descargado", { nombre: name, entradas: entries.length });
  }
  WAAS.saveLog = saveLog;

  const fmtT = (t) => (t >= 60 ? Math.floor(t / 60) + ":" + (t % 60).toFixed(2).padStart(5, "0") : t.toFixed(2) + " s");
  const fmtB = (b) => (b >= 1e6 ? (b / 1e6).toFixed(2) + " MB" : Math.round(b / 1000) + " KB");
  const isDark = () => {
    try {
      return document.body.classList.contains("dark") || document.documentElement.classList.contains("dark") ||
        matchMedia("(prefers-color-scheme: dark)").matches;
    } catch (e) { return false; }
  };
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  };
  const baseName = (f) => (f && f.name.replace(/\.[^.]+$/, "")) || "sticker";

  function mount() {
    if (document.getElementById("waas-root")) return;
    const host = h("div", { id: "waas-root" });
    document.body.append(host);
    const root = host.attachShadow({ mode: "open" });
    attachStyles(root);

    const T = (k, vars) => (WAAS.t ? WAAS.t(k, vars) : k);
    const langUpdaters = [];
    const onLang = (fn) => { langUpdaters.push(fn); fn(); };
    const tr = (el, prop, key, vars) => { onLang(() => { el[prop] = T(key, typeof vars === "function" ? vars() : vars); }); return el; };
    const tx = (el, key, vars) => tr(el, "textContent", key, vars);

    // Estado compartido: solo puede haber una operación a la vez en todo el panel.
    const G = { busy: false, forms: [], refreshTabs: () => {} };
    const setBusy = (b) => { G.busy = b; G.forms.forEach((f) => f.refresh()); G.refreshTabs(); };
    const run = async (name, fn) => {
      const ac = new AbortController();
      G.abort = ac;
      setBusy(true);
      try { return await WAAS.run(name, () => fn(ac.signal)); } finally { G.abort = null; setBusy(false); }
    };

    // ============================================================ línea de tiempo con asas
    // kind "video": muestra el video y salta al cuadro donde quedan las asas.
    // kind "audio": muestra la forma de onda; el reproductor queda oculto.
    function makeTrimmer(kind, hintKey) {
      const isVideo = kind === "video";
      const media = isVideo ? h("video", { playsInline: true, preload: "auto" }) : h("audio", { preload: "auto" });
      const wave = isVideo ? null : h("canvas");
      const selBar = h("div", { class: "sel" });
      const hS = tr(h("div", { class: "handle" }), "title", "trim.startHandle");
      const hE = tr(h("div", { class: "handle" }), "title", "trim.endHandle");
      const ph = h("div", { class: "ph" });
      const track = tr(h("div", { class: "track" + (isVideo ? "" : " audio") }, wave, selBar, ph, hS, hE), "title", "trim.trackTitle");
      const tLeft = h("span"), tRight = h("span");
      const playSegBtn = tr(h("button", { class: "sec" }), "textContent", "trim.playSeg");
      const playCurBtn = tr(h("button", { class: "sec" }), "textContent", "trim.playCur");
      const playEndBtn = tr(h("button", { class: "sec" }), "textContent", "trim.playEnd");
      const curLbl = h("span", { class: "muted grow", style: "text-align:right" });
      const startNum = h("input", { type: "number", min: 0, step: 0.01 });
      const endNum = h("input", { type: "number", min: 0, step: 0.01 });
      const startCur = tr(tr(h("button", { class: "sec" }), "textContent", "trim.useCursor"), "title", "trim.useCursorStart");
      const endCur = tr(tr(h("button", { class: "sec" }), "textContent", "trim.useCursor"), "title", "trim.useCursorEnd");
      const lenLbl = h("span", { class: "muted" });
      const tState = { start: 0, end: 0, playhead: 0, stopAt: null, dur: 0, offset: 0, url: null, peaks: null, peakMax: 1, muted: false, cropMode: "off", crop: null };
      const listeners = new Set();
      const emit = () => listeners.forEach((fn) => fn());
      const mkStep = (txt, titleKey, fn) => tr(h("button", { class: "sec icon", textContent: txt, onclick: fn }), "title", titleKey);
      const hintEl = hintKey ? tr(h("div", { class: "muted", style: "margin-top:6px" }), "textContent", hintKey) : null;

      // Interactive video cropper (Off / Free / 1:1)
      let stage = media, cropRow = null, layoutCrop = () => {};
      if (isVideo) {
        const cropLayer = h("div", { class: "crop-layer", style: "display:none" });
        const cropBox = h("div", { class: "crop-box" });
        const handles = [
          ["nw", "0%", "0%", "nwse-resize"], ["n", "50%", "0%", "ns-resize"], ["ne", "100%", "0%", "nesw-resize"],
          ["e", "100%", "50%", "ew-resize"], ["se", "100%", "100%", "nwse-resize"], ["s", "50%", "100%", "ns-resize"],
          ["sw", "0%", "100%", "nesw-resize"], ["w", "0%", "50%", "ew-resize"],
        ];
        for (const [id, lx, ty, cur] of handles) {
          cropBox.append(h("div", { class: "crop-h", "data-h": id, style: `left:${lx};top:${ty};cursor:${cur}` }));
        }
        cropLayer.append(cropBox);
        stage = h("div", { class: "vstage" }, media, cropLayer);

        const btnOff = tr(h("button"), "textContent", "crop.off");
        const btnFree = tr(h("button"), "textContent", "crop.free");
        const btnSq = tr(h("button"), "textContent", "crop.square");
        const resetBtn = tr(h("button", { class: "sec", style: "display:none" }), "textContent", "crop.reset");
        const sizeLbl = h("span", { class: "muted" });
        cropRow = h("div", { class: "row", style: "margin-top:6px" },
          tr(h("span"), "textContent", "crop.label"),
          h("span", { class: "seg" }, btnOff, btnFree, btnSq),
          resetBtn, sizeLbl);

        const videoRect = () => {
          const cw = media.clientWidth || 0, ch = media.clientHeight || 0;
          const vw = media.videoWidth || 0, vh = media.videoHeight || 0;
          if (!cw || !ch || !vw || !vh) return null;
          const s = Math.min(cw / vw, ch / vh);
          const rw = vw * s, rh = vh * s;
          return { x: (cw - rw) / 2, y: (ch - rh) / 2, w: rw, h: rh, vw, vh };
        };

        const defaultCrop = (mode) => {
          const vw = media.videoWidth || 1, vh = media.videoHeight || 1;
          if (mode === "1:1") {
            const side = Math.min(vw, vh);
            const w = side / vw, hgt = side / vh;
            return { x: (1 - w) / 2, y: (1 - hgt) / 2, w, h: hgt };
          }
          return { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
        };

        layoutCrop = () => {
          const on = tState.cropMode !== "off" && tState.dur > 0;
          btnOff.classList.toggle("on", tState.cropMode === "off");
          btnFree.classList.toggle("on", tState.cropMode === "free");
          btnSq.classList.toggle("on", tState.cropMode === "1:1");
          resetBtn.style.display = on ? "" : "none";
          const vr = on ? videoRect() : null;
          if (!on || !vr || !tState.crop) {
            cropLayer.style.display = "none";
            sizeLbl.textContent = on ? T("crop.hint") : "";
            return;
          }
          cropLayer.style.display = "";
          cropLayer.style.left = vr.x + "px";
          cropLayer.style.top = vr.y + "px";
          cropLayer.style.width = vr.w + "px";
          cropLayer.style.height = vr.h + "px";
          const c = tState.crop;
          cropBox.style.left = (c.x * 100) + "%";
          cropBox.style.top = (c.y * 100) + "%";
          cropBox.style.width = (c.w * 100) + "%";
          cropBox.style.height = (c.h * 100) + "%";
          sizeLbl.textContent = `${Math.round(c.w * vr.vw)}×${Math.round(c.h * vr.vh)} px`;
        };

        const setCropMode = (mode) => {
          if (G.busy) return;
          tState.cropMode = mode;
          if (mode === "off") tState.crop = null;
          else if (mode === "1:1") tState.crop = defaultCrop("1:1");
          else if (!tState.crop) tState.crop = defaultCrop("free");
          layoutCrop();
          emit();
        };
        btnOff.addEventListener("click", () => setCropMode("off"));
        btnFree.addEventListener("click", () => setCropMode("free"));
        btnSq.addEventListener("click", () => setCropMode("1:1"));
        resetBtn.addEventListener("click", () => {
          if (G.busy || tState.cropMode === "off") return;
          tState.crop = defaultCrop(tState.cropMode);
          layoutCrop();
          emit();
        });

        let cDrag = null;
        cropBox.addEventListener("pointerdown", (ev) => {
          if (G.busy || !tState.crop) return;
          const vr = videoRect();
          if (!vr) return;
          ev.preventDefault();
          ev.stopPropagation();
          const handle = ev.target && ev.target.dataset ? ev.target.dataset.h : null;
          cDrag = { h: handle || "move", sx: ev.clientX, sy: ev.clientY, start: { ...tState.crop }, vr };
          cropBox.setPointerCapture(ev.pointerId);
        });
        cropBox.addEventListener("pointermove", (ev) => {
          if (!cDrag) return;
          const { h: mode, sx, sy, start, vr } = cDrag;
          const dx = (ev.clientX - sx) / vr.w;
          const dy = (ev.clientY - sy) / vr.h;
          const MIN = 0.08;
          let { x, y, w, h: hh } = start;
          if (mode === "move") {
            x = Math.max(0, Math.min(1 - w, x + dx));
            y = Math.max(0, Math.min(1 - hh, y + dy));
          } else {
            let r = x + w, b = y + hh;
            if (mode.includes("w")) x = Math.max(0, Math.min(r - MIN, x + dx));
            if (mode.includes("e")) r = Math.min(1, Math.max(x + MIN, r + dx));
            if (mode.includes("n")) y = Math.max(0, Math.min(b - MIN, y + dy));
            if (mode.includes("s")) b = Math.min(1, Math.max(y + MIN, b + dy));
            w = r - x; hh = b - y;
            if (tState.cropMode === "1:1") {
              // Enforce 1:1 square in actual video pixels
              const pxW = w * vr.vw, pxH = hh * vr.vh;
              let sidePx = (mode === "n" || mode === "s") ? pxH : (mode === "w" || mode === "e") ? pxW : Math.min(pxW, pxH);
              const minPx = Math.min(vr.vw, vr.vh) * MIN;
              sidePx = Math.max(minPx, Math.min(sidePx, (mode.includes("w") ? start.x + start.w : 1 - x) * vr.vw, (mode.includes("n") ? start.y + start.h : 1 - y) * vr.vh));
              const nw = sidePx / vr.vw, nh = sidePx / vr.vh;
              if (mode.includes("w")) x = (start.x + start.w) - nw;
              if (mode.includes("n")) y = (start.y + start.h) - nh;
              w = nw; hh = nh;
            }
          }
          tState.crop = { x, y, w, h: hh };
          layoutCrop();
          emit();
        });
        const endCDrag = () => { cDrag = null; };
        cropBox.addEventListener("pointerup", endCDrag);
        cropBox.addEventListener("pointercancel", endCDrag);
        media.addEventListener("loadedmetadata", layoutCrop);
        if (typeof ResizeObserver !== "undefined") new ResizeObserver(layoutCrop).observe(media);
        onLang(layoutCrop);
      }

      const el = h("div", null,
        isVideo ? stage : null, cropRow, track, h("div", { class: "times" }, tLeft, tRight),
        h("div", { class: "row" }, playSegBtn, playCurBtn, playEndBtn, curLbl),
        h("div", { class: "trim" },
          tr(h("span"), "textContent", "trim.start"),
          h("span", { class: "row", style: "margin:0" }, mkStep("−", "trim.prevFrame", () => setStart(tState.start - FRAME)), startNum, mkStep("+", "trim.nextFrame", () => setStart(tState.start + FRAME))),
          h("span", { class: "row", style: "margin:0" }, startCur),
          tr(h("span"), "textContent", "trim.end"),
          h("span", { class: "row", style: "margin:0" }, mkStep("−", "trim.prevFrame", () => setEnd(tState.end - FRAME)), endNum, mkStep("+", "trim.nextFrame", () => setEnd(tState.end + FRAME))),
          h("span", { class: "row", style: "margin:0" }, endCur, lenLbl)),
        hintEl);

      const layout = () => {
        const d = tState.dur || 1;
        const pct = (x) => Math.max(0, Math.min(100, (x / d) * 100)) + "%";
        selBar.style.left = pct(tState.start);
        selBar.style.width = Math.max(0, ((tState.end - tState.start) / d) * 100) + "%";
        hS.style.left = pct(tState.start);
        hE.style.left = pct(tState.end);
        ph.style.left = pct(tState.playhead);
        tLeft.textContent = "0 s";
        tRight.textContent = fmtT(tState.dur);
        curLbl.textContent = T("trim.cursor", { time: fmtT(tState.playhead) });
        if (root.activeElement !== startNum) startNum.value = tState.start.toFixed(2);
        if (root.activeElement !== endNum) endNum.value = tState.end.toFixed(2);
        lenLbl.textContent = T("trim.duration", { time: fmtT(tState.end - tState.start) });
      };
      onLang(layout);

      const drawWave = () => {
        if (!wave) return;
        const w = track.clientWidth, hh = track.clientHeight;
        if (!w) return;
        const dpr = window.devicePixelRatio || 1;
        wave.width = Math.round(w * dpr); wave.height = Math.round(hh * dpr);
        const ctx = wave.getContext("2d");
        ctx.clearRect(0, 0, wave.width, wave.height);
        if (!tState.peaks) return;
        ctx.fillStyle = getComputedStyle(track).getPropertyValue("--muted").trim() || "#667781";
        const n = tState.peaks.length, cols = wave.width, mid = wave.height / 2, norm = 1 / (tState.peakMax || 1);
        for (let x = 0; x < cols; x++) {
          const a = Math.floor((x / cols) * n), b = Math.max(a + 1, Math.floor(((x + 1) / cols) * n));
          let p = 0;
          for (let i = a; i < b && i < n; i++) if (tState.peaks[i] > p) p = tState.peaks[i];
          const hgt = Math.max(1, p * norm * (wave.height - 4));
          ctx.fillRect(x, mid - hgt / 2, 1, hgt);
        }
      };
      if (wave && typeof ResizeObserver !== "undefined") new ResizeObserver(drawWave).observe(track);

      // Saltos encadenados: el siguiente se pide cuando terminó el anterior (arrastre fluido).
      let seeking = false, pendingSeek = null;
      const seekTo = (x) => { pendingSeek = x; if (!seeking) doSeek(); };
      const doSeek = () => {
        if (pendingSeek == null) return;
        const x = pendingSeek; pendingSeek = null; seeking = true;
        tState.playhead = x;
        media.currentTime = tState.offset + x;
        layout();
      };
      media.addEventListener("seeked", () => { seeking = false; if (pendingSeek != null) doSeek(); });

      const changed = () => { layout(); emit(); };
      const setStart = (x, seek = true) => {
        if (!tState.dur) return;
        tState.start = Math.max(0, Math.min(x, tState.end - MIN_LEN));
        changed();
        if (seek) { stop(); seekTo(tState.start); }
      };
      const setEnd = (x, seek = true) => {
        if (!tState.dur) return;
        tState.end = Math.min(tState.dur, Math.max(x, tState.start + MIN_LEN));
        changed();
        if (seek) { stop(); seekTo(Math.max(tState.start, tState.end - FRAME)); }
      };

      const tAt = (ev) => {
        const r = track.getBoundingClientRect();
        return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * tState.dur;
      };
      let drag = null;
      track.addEventListener("pointerdown", (ev) => {
        if (!tState.dur || G.busy) return;
        drag = ev.target === hS ? "s" : ev.target === hE ? "e" : "p";
        track.setPointerCapture(ev.pointerId);
        stop();
        applyDrag(ev);
      });
      track.addEventListener("pointermove", (ev) => { if (drag) applyDrag(ev); });
      const endDrag = () => { drag = null; };
      track.addEventListener("pointerup", endDrag);
      track.addEventListener("pointercancel", endDrag);
      const applyDrag = (ev) => {
        const x = tAt(ev);
        if (drag === "s") setStart(x);
        else if (drag === "e") setEnd(x);
        else seekTo(x);
      };
      startNum.addEventListener("change", () => setStart(+startNum.value || 0));
      endNum.addEventListener("change", () => setEnd(+endNum.value || 0));
      startCur.addEventListener("click", () => setStart(tState.playhead));
      endCur.addEventListener("click", () => setEnd(tState.playhead));

      let raf = 0;
      const tick = () => {
        tState.playhead = Math.max(0, media.currentTime - tState.offset);
        layout();
        if (tState.stopAt != null && media.currentTime >= tState.offset + tState.stopAt) { stop(); return; }
        if (!media.paused) raf = requestAnimationFrame(tick);
      };
      function stop() {
        cancelAnimationFrame(raf);
        if (!media.paused) media.pause();
        tState.stopAt = null;
      }
      const play = (from, to, muted = tState.muted) => {
        stop();
        tState.stopAt = to;
        media.muted = muted;
        seeking = false; pendingSeek = null;
        media.currentTime = tState.offset + from;
        return media.play().then(() => { raf = requestAnimationFrame(tick); }).catch((e) => log("warn", "ui:reproducir", e));
      };
      const toggleRange = (from, to) => { if (!media.paused) stop(); else play(from, to); };
      playSegBtn.addEventListener("click", () => toggleRange(tState.start, tState.end));
      playCurBtn.addEventListener("click", () => toggleRange(tState.playhead >= tState.start && tState.playhead < tState.end - 0.1 ? tState.playhead : tState.start, tState.end));
      playEndBtn.addEventListener("click", () => toggleRange(Math.max(tState.start, tState.end - 2), tState.end));

      const load = (file, { duration, offset = 0, peaks = null, peakMax = 1 }) => {
        stop();
        if (tState.url) URL.revokeObjectURL(tState.url);
        tState.url = URL.createObjectURL(file);
        Object.assign(tState, { dur: duration, offset, start: 0, end: Math.min(duration, DEFAULT_LEN), playhead: 0, peaks, peakMax, cropMode: "off", crop: null });
        media.addEventListener("loadeddata", () => seekTo(0), { once: true });
        media.src = tState.url;
        changed();
        layoutCrop();
        requestAnimationFrame(drawWave);
      };
      const clear = () => {
        stop();
        if (tState.url) URL.revokeObjectURL(tState.url);
        tState.url = null;
        media.removeAttribute("src");
        Object.assign(tState, { dur: 0, start: 0, end: 0, playhead: 0, peaks: null, cropMode: "off", crop: null });
        changed();
        layoutCrop();
        drawWave();
      };

      layout();
      return {
        el, media, load, clear, stop, play, layout, drawWave,
        onChange: (fn) => listeners.add(fn),
        setMuted: (m) => { tState.muted = m; media.muted = m; },
        get loaded() { return tState.dur > 0; },
        get start() { return tState.start; },
        get end() { return tState.end; },
        get len() { return tState.end - tState.start; },
        get crop() { return tState.cropMode === "off" ? null : tState.crop; },
        get key() { return tState.start.toFixed(3) + "-" + tState.end.toFixed(3); },
      };
    }

    // ============================================================ secciones comunes
    const section = (n, titleKey, ...body) => h("section", { class: "off" }, h("h3", null, h("span", { class: "n" }, String(n)), tr(h("span"), "textContent", titleKey)), ...body);

    // Selector de archivo: botón + texto de estado.
    function makePicker(labelKey, accept, hintKey) {
      const input = h("input", { type: "file", accept, style: "display:none" });
      const btn = tr(h("button", { class: "act" }), "textContent", labelKey);
      const info = h("span", { class: "muted" });
      let renderInfo = () => T(hintKey);
      onLang(() => { info.textContent = renderInfo(); });
      btn.addEventListener("click", () => input.click());
      return {
        el: h("div", { class: "row" }, btn, info, input), btn, info,
        setInfo: (key, vars) => { renderInfo = () => T(key, vars); info.textContent = renderInfo(); },
        setRaw: (fn) => { renderInfo = fn; info.textContent = renderInfo(); },
        onPick: (fn) => input.addEventListener("change", () => {
          const f = input.files && input.files[0];
          input.value = "";
          if (f) fn(f);
        }),
      };
    }

    // Sección de audio aparte (pestañas 2 y 3): archivo + tramo con forma de onda.
    function makeAudioSource(onChange) {
      const picker = makePicker("pick.audio", "audio/*,video/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,.mp4,.mov,.webm", "pick.audioHint");
      const trimmer = makeTrimmer("audio", "trim.hintAudio");
      const wrap = h("div", { style: "display:none" }, trimmer.el);
      const s = { file: null };
      picker.onPick(async (f) => {
        picker.setInfo("pick.reading", { name: f.name });
        await run("audio", async () => {
          try {
            const a = await WAAS.probeAudio(f);
            s.file = f;
            trimmer.load(f, { duration: a.duration, peaks: a.peaks, peakMax: a.peakMax });
            wrap.style.display = "";
            picker.setRaw(() => `${f.name} · ${fmtT(a.duration)}${a.peakMax < 0.001 ? T("pick.noSound") : ""}`);
            log("info", "ui:audio-elegido", { nombre: f.name, tipo: f.type, bytes: f.size, duracion: a.duration, canales: a.channels, pico: +a.peakMax.toFixed(4) });
          } catch (e) {
            log("error", "ui:audio-error", e);
            picker.setInfo("pick.readErr", { msg: e.message });
            s.file = null;
            trimmer.clear();
            wrap.style.display = "none";
          }
        });
        onChange();
      });
      trimmer.onChange(onChange);
      return {
        els: [picker.el, wrap], trimmer, picker,
        get ready() { return !!s.file && trimmer.loaded; },
        get params() { return s.file ? { file: s.file, start: trimmer.start, dur: trimmer.len } : null; },
        get key() { return s.file ? s.file.name + s.file.size + "|" + trimmer.key : ""; },
      };
    }

    // Formato: encuadre + (opcional) tabla de resolución × fps.
    // getParams() devuelve { visual, audio, fit } o null si faltan datos.
    function makeFormat({ getParams, grid = true, sync = true, still = false, extras = [] }) {
      const f = { mode: "ajustar", an: null, anKey: null, sel: null };
      const segAjustar = tr(h("button", { class: "on" }), "textContent", "fmt.fit");
      const segRecortar = tr(h("button"), "textContent", "fmt.crop");
      const calcBtn = tr(h("button", { class: "act" }), "textContent", "fmt.calc");
      const calcInfo = h("span", { class: "muted" });
      let calcState = "hint";
      const staleLbl = tr(h("div", { class: "stale", style: "display:none" }), "textContent", "fmt.stale");
      // Barra propia del cálculo (la de "Crear y enviar" es solo para crear).
      const calcBarIn = h("div");
      const calcBar = h("div", { class: "bar", style: "display:none" }, calcBarIn);
      const gridTbl = h("table", { class: "grid" });
      const legend = h("div", { class: "legend" },
        h("span", null, h("i", { style: "background:var(--ok-bg)" }), tr(h("span"), "textContent", "fmt.legendOk")),
        h("span", null, h("i", { style: "background:var(--warn-bg)" }), tr(h("span"), "textContent", "fmt.legendLow")),
        h("span", null, tr(h("span"), "textContent", "fmt.legendNo")),
        h("span", null, tr(h("span"), "textContent", "fmt.legendRec")));
      const chosenLbl = h("div", { class: "muted", style: "margin-top:6px" });
      const gridWrap = h("div", { style: "display:none" }, gridTbl, legend, chosenLbl);
      const syncNum = h("input", { type: "number", min: 0, max: 1000, step: 10, value: store.get("waas-compensacion-ms", 0) });
      syncNum.addEventListener("change", () => { store.set("waas-compensacion-ms", +syncNum.value || 0); api.onUpdate(); });
      const stillChk = h("input", { type: "checkbox", onchange: () => api.onUpdate() });
      const advRows = [];
      if (sync) advRows.push(h("div", { class: "row" }, tr(h("span"), "textContent", "fmt.syncLabel"), syncNum,
        tr(h("span", { class: "muted" }), "textContent", "fmt.syncHint")));
      if (still) advRows.push(h("label", { class: "chk" }, stillChk, h("span", null, tr(h("span"), "textContent", "fmt.stillLabel"),
        tr(h("div", { class: "muted" }), "textContent", "fmt.stillHint"))));
      const advanced = advRows.length ? h("details", null, tr(h("summary"), "textContent", "fmt.advanced"), ...advRows) : null;

      // Clave del análisis: solo lo que cambia los cuadros del sticker. El audio se sube aparte (no
      // suma al peso del sticker), así que solo cuenta su duración cuando la animación se ajusta a él.
      const fileId = (x) => (x ? x.name + "|" + x.size + "|" + x.lastModified : "");
      const key = () => {
        const p = getParams();
        if (!p) return null;
        const v = p.visual;
        const followsAudio = v.kind === "image" || p.fit !== "independiente";
        return JSON.stringify([v.kind, fileId(v.file), v.start, v.dur, v.crop || null, followsAudio ? p.fit : "", followsAudio ? +p.audio.dur.toFixed(3) : "", f.mode]);
      };
      // Clave del resultado: todo lo que cambia el sticker o su audio (el paquete y el autor se aplican al enviar).
      const fullKey = () => {
        const p = getParams();
        if (!p) return null;
        return JSON.stringify([key(), fileId(p.audio.file), +p.audio.start.toFixed(3), +p.audio.dur.toFixed(3), p.fit, f.sel, api.options()]);
      };
      const fresh = () => !!f.an && f.anKey === key();
      const renderGrid = () => {
        if (!grid || !f.an) { gridWrap.style.display = "none"; return; }
        gridWrap.style.display = "";
        const cellMap = new Map();
        const activeSides = new Set();
        const activeFps = new Set();
        for (const c of f.an.cells) {
          cellMap.set(c.side + "|" + c.fps, c);
          if (c.estado !== "fuera") { activeSides.add(c.side); activeFps.add(c.fps); }
        }
        const sides = WAAS.limits.SIDES.filter((s) => activeSides.has(s));
        const fpsList = WAAS.limits.FPS_LIST.filter((fps) => activeFps.has(fps));
        const thead = h("thead", null, h("tr", null, h("th"), ...fpsList.map((fps) => h("th", null, String(fps)))));
        const tbody = h("tbody");
        for (const side of sides) {
          const row = h("tr", null, h("th", { class: "side" }, `${side} px`));
          for (const fps of fpsList) {
            const c = cellMap.get(side + "|" + fps) || { estado: "fuera" };
            const isAuto = f.an.auto && f.an.auto.side === side && f.an.auto.fps === fps;
            const isSel = f.sel && f.sel.side === side && f.sel.fps === fps;
            const canPick = c.estado === "ok" || c.estado === "baja";
            const txt = c.estado === "fuera" ? "—" : c.estado === "no" ? "✕" : (isAuto ? "★ " : "") + Math.round(c.est / 1000);
            const title = c.estado === "fuera" ? T("fmt.cellNa")
              : c.estado === "no" ? T("fmt.cellNo", { size: fmtB(c.estMin) })
              : c.estado === "baja" ? T("fmt.cellLow", { size: fmtB(c.est) }) : "";
            row.append(h("td", null, h("button", {
              class: c.estado + (isSel ? " sel" : ""),
              title,
              disabled: G.busy || !canPick,
              onclick: () => { if (!G.busy && canPick) { f.sel = { side, fps }; api.onUpdate(); } },
            }, txt)));
          }
          tbody.append(row);
        }
        gridTbl.replaceChildren(thead, tbody);
        const selCell = f.sel && cellMap.get(f.sel.side + "|" + f.sel.fps);
        chosenLbl.textContent = selCell
          ? T("fmt.chosen", { side: selCell.side, fps: selCell.fps, size: fmtB(selCell.est), low: selCell.estado === "baja" ? T("fmt.chosenLow") : "" })
          : "";
      };
      const reset = () => { if (f.an) WAAS.release(f.an); f.an = null; f.sel = null; calcState = "hint"; calcInfo.textContent = T("fmt.calcHint"); renderGrid(); };
      calcInfo.textContent = T("fmt.calcHint");

      onLang(() => {
        if (calcState === "hint") calcInfo.textContent = T("fmt.calcHint");
        else if (calcState === "ready" && f.an) calcInfo.textContent = f.sel ? T("fmt.ready", { sec: (f.an.ms / 1000).toFixed(1) }) : T("fmt.noneFits");
        else if (calcState === "cancelled") calcInfo.textContent = T("fmt.cancelled");
        renderGrid();
      });

      segAjustar.addEventListener("click", () => { f.mode = "ajustar"; api.onUpdate(); });
      segRecortar.addEventListener("click", () => { f.mode = "recortar"; api.onUpdate(); });
      calcBtn.addEventListener("click", async () => {
        const p = getParams();
        if (!p) return;
        reset();
        const k = key();
        api.onUpdate();
        try {
          calcState = "progress";
          const an = await run("analizar", (signal) => WAAS.analyze({
            ...p, mode: f.mode, signal,
            onProgress: (txt, frac) => { calcInfo.textContent = txt; api.setProgress(frac); },
          }));
          f.an = an; f.anKey = k;
          f.sel = an.auto ? { side: an.auto.side, fps: an.auto.fps } : null;
          calcState = "ready";
          calcInfo.textContent = f.sel ? T("fmt.ready", { sec: (an.ms / 1000).toFixed(1) }) : T("fmt.noneFits");
        } catch (e) {
          calcState = e.name === "AbortError" ? "cancelled" : "error";
          calcInfo.textContent = e.name === "AbortError" ? T("fmt.cancelled") : T("fmt.error", { msg: e.message });
        }
        api.setProgress(0);
        api.onUpdate();
      });

      const body = [...extras, h("div", { class: "row" }, tr(h("span"), "textContent", "fmt.frame"), h("span", { class: "seg" }, segAjustar, segRecortar))];
      if (grid) body.push(h("div", { class: "row" }, calcBtn, calcInfo), calcBar, staleLbl, gridWrap);
      if (advanced) body.push(advanced);

      const api = {
        body,
        onUpdate: () => {},
        setProgress: (frac) => { calcBar.style.display = frac > 0 ? "" : "none"; calcBarIn.style.width = Math.round(frac * 100) + "%"; },
        refresh() {
          const has = !!getParams();
          const stale = !!f.an && !fresh();
          staleLbl.style.display = stale ? "" : "none";
          calcBtn.disabled = G.busy || !has;
          segAjustar.disabled = segRecortar.disabled = G.busy;
          segAjustar.classList.toggle("on", f.mode === "ajustar");
          segRecortar.classList.toggle("on", f.mode === "recortar");
          renderGrid();
        },
        // ¿Se puede crear ya? Con tabla hace falta haber calculado y elegido una casilla.
        get ready() { return grid ? fresh() && !!f.sel : !!getParams(); },
        reset,
        fullKey,
        options: () => ({ syncMs: sync ? +syncNum.value || 0 : 0, still: still && stillChk.checked }),
        // Devuelve el análisis y la combinación para crear. Sin tabla se analiza en el momento.
        async prepare(signal, onProgress) {
          const p = getParams();
          if (grid) return { an: f.an, side: f.sel.side, fps: f.sel.fps, audio: p.audio, temp: false };
          const an = await WAAS.analyze({ ...p, mode: f.mode, signal, onProgress });
          return { an, side: an.auto.side, fps: an.auto.fps, audio: p.audio, temp: true };
        },
      };
      return api;
    }

    // Crear y enviar: datos del paquete, creación, vista previa y envío.
    function makeCreate({ fmt, getBase }) {
      const META_KEY = "waas-metadatos";
      const packInput = tr(h("input", { type: "text", maxLength: 128 }), "placeholder", "create.packPh");
      const authorInput = tr(h("input", { type: "text", maxLength: 128 }), "placeholder", "create.authorPh");
      const loadMeta = () => { const m = store.get(META_KEY, {}) || {}; packInput.value = m.paquete || ""; authorInput.value = m.autor || ""; };
      const saveMeta = () => store.set(META_KEY, { paquete: packInput.value, autor: authorInput.value });
      loadMeta();
      packInput.addEventListener("change", saveMeta);
      authorInput.addEventListener("change", saveMeta);
      const createBtn = h("button", { class: "act" });
      const cancelBtn = tr(h("button", { class: "sec", style: "display:none" }), "textContent", "create.cancel");
      const barIn = h("div");
      const status = h("div", { class: "status" });
      const resImg = tr(h("img", { class: "thumb" }), "alt", "create.previewAlt");
      const resAudio = h("audio", { controls: true });
      const resInfo = h("div", { class: "muted", style: "max-width:380px" });
      const togetherBtn = tr(h("button", { class: "sec" }), "textContent", "create.together");
      const destSel = h("select", null,
        tr(h("option", { value: "abierto-solo" }), "textContent", "create.destOpen"),
        tr(h("option", { value: "abierto" }), "textContent", "create.destOpenFwd"),
        tr(h("option", { value: "propio" }), "textContent", "create.destSelf"));
      const sendBtn = tr(h("button", { class: "act" }), "textContent", "create.send");
      const dlBtn = tr(h("button", { class: "sec" }), "textContent", "create.download");
      const staleNote = tr(h("div", { class: "stale", style: "display:none;margin-top:8px" }), "textContent", "create.stale");
      const resultBox = h("div", { class: "result" }, resImg, h("div", null, resAudio, h("div", { class: "row" }, togetherBtn), resInfo));
      const result = h("div", { style: "display:none" }, staleNote, resultBox,
        h("div", { class: "row", style: "margin-top:10px" }, destSel, sendBtn, dlBtn));
      const c = { result: null, key: null, urls: [] };
      const updateResInfo = () => {
        if (!c.result) return;
        const i = c.result.info;
        const durTxt = Math.abs(i.duracion - i.duracionAudio) > 0.05 ? T("create.infoImgAudio", { img: fmtT(i.duracion), aud: fmtT(i.duracionAudio) }) : fmtT(i.duracion);
        resInfo.textContent = T("create.infoLine", {
          dur: durTxt, side: i.lado, fps: i.fps ? " · " + i.fps + " fps" : "",
          still: i.isAnimated ? "" : T("create.infoStill"), q: Math.round(i.calidad * 100),
          webp: fmtB(i.webpBytes), est: i.estimado ? T("create.infoEst", { est: fmtB(i.estimado) }) : "",
          ogg: fmtB(i.oggBytes), kbps: i.audioKbps,
        });
      };
      let statusKey = null;
      const setStatus = (txt, frac, isErr, key = null) => {
        statusKey = key;
        status.textContent = txt || "";
        status.className = "status" + (isErr ? " err" : "");
        if (frac != null) barIn.style.width = Math.round(frac * 100) + "%";
      };
      const revoke = () => { c.urls.forEach((u) => URL.revokeObjectURL(u)); c.urls = []; };
      const clear = () => { c.result = null; c.key = null; result.style.display = "none"; revoke(); setStatus("", 0); };

      createBtn.addEventListener("click", async () => {
        if (!fmt.ready) return;
        result.style.display = "none";
        try {
          const k = fmt.fullKey();
          const res = await run("crear", async (signal) => {
            const p = await fmt.prepare(signal, (t, f) => setStatus(t, f * 0.3));
            try {
              return await WAAS.create(p.an, {
                side: p.side, fps: p.fps, audio: p.audio, ...fmt.options(),
                packName: packInput.value, publisher: authorInput.value,
                onProgress: (t, f) => setStatus(t, f), signal,
              });
            } finally {
              if (p.temp) WAAS.release(p.an);
            }
          });
          c.result = res;
          c.key = k;
          revoke();
          const u1 = URL.createObjectURL(res.webp), u2 = URL.createObjectURL(res.ogg);
          c.urls.push(u1, u2);
          resImg.src = u1; resAudio.src = u2;
          updateResInfo();
          result.style.display = "";
          setStatus(T("create.ready"), 1, false, "create.ready");
        } catch (e) {
          setStatus(e.name === "AbortError" ? T("fmt.cancelled") : T("fmt.error", { msg: e.message }), 0, e.name !== "AbortError", e.name === "AbortError" ? "fmt.cancelled" : null);
        }
        // run() desbloquea el panel antes de que el resultado quede guardado: se refresca otra vez aquí
        // (sin esto, el botón Enviar quedaba gris hasta cambiar de pestaña).
        api.onUpdate();
      });
      cancelBtn.addEventListener("click", () => { if (G.abort) G.abort.abort(); });

      // Reproduce la animación desde el principio junto con el audio, como al tocar el sticker.
      togetherBtn.addEventListener("click", () => {
        if (!c.result) return;
        const u = resImg.src;
        resImg.src = "";
        resImg.src = u;
        resAudio.currentTime = 0;
        resAudio.play().catch((e) => log("warn", "ui:reproducir", e));
      });

      sendBtn.addEventListener("click", async () => {
        if (!c.result) return;
        const dest = destSel.value;
        try {
          await run("enviar", async () => {
            // Aplica el paquete y el autor escritos ahora (pueden haber cambiado después de crear).
            const i = c.result.info;
            if (packInput.value.trim() !== (i.paquete || "") || authorInput.value.trim() !== (i.autor || "")) {
              c.result.webp = await WAAS.retagWebp(c.result.webp, { packName: packInput.value, publisher: authorInput.value, soundSha: i.soundSha256 });
              i.paquete = packInput.value.trim(); i.autor = authorInput.value.trim();
              log("info", "metadatos:actualizados", { paquete: i.paquete, autor: i.autor, webpBytes: c.result.webp.size });
            }
            saveMeta();
            await WAAS.wa.publish(c.result, {
              destino: dest === "propio" ? "propio" : "abierto",
              abrirReenviar: dest !== "abierto-solo",
              onProgress: (t) => setStatus(t),
            });
          });
          const sk = dest === "abierto-solo" ? "create.sent" : "create.sentFwd";
          setStatus(T(sk), 1, false, sk);
          api.onSent();
        } catch (e) {
          setStatus(T("create.sendErr", { msg: e.message }), 0, true);
        }
      });
      dlBtn.addEventListener("click", () => {
        if (!c.result) return;
        const base = getBase();
        download(c.result.webp, base + ".webp");
        download(c.result.ogg, base + ".ogg");
        log("info", "ui:descarga-archivos", { base });
      });

      const api = {
        body: [
          h("div", null,
            tr(h("div", { class: "muted" }), "textContent", "create.metaHint"),
            h("div", { class: "meta" }, tr(h("span"), "textContent", "create.pack"), packInput, tr(h("span"), "textContent", "create.author"), authorInput)),
          h("div", { class: "row" }, createBtn, cancelBtn), h("div", { class: "bar" }, barIn), status, result,
        ],
        onSent: () => {},
        onUpdate: () => {},
        setStatus, clear, loadMeta,
        get hasResult() { return !!c.result; },
        refresh() {
          const stale = !!c.result && c.key !== fmt.fullKey();
          const done = !!c.result && !stale;
          createBtn.textContent = done ? T("create.btnDone") : c.result ? T("create.btnChanged") : T("create.btn");
          createBtn.disabled = G.busy || !fmt.ready || done;
          staleNote.style.display = stale ? "" : "none";
          resultBox.style.opacity = stale ? ".45" : "";
          sendBtn.disabled = G.busy || !c.result;
          cancelBtn.style.display = G.busy && api.isActive() ? "" : "none";
        },
        isActive: () => true,
      };
      onLang(() => {
        updateResInfo();
        api.refresh();
        if (statusKey) status.textContent = T(statusKey);
      });
      return api;
    }

    // Arma un formulario completo a partir de sus secciones de origen.
    function makeForm({ id, titleKey, descKey, sources, fmt, getBase, onShow, stop }) {
      const create = makeCreate({ fmt, getBase });
      let n = 0;
      const stepTitles = [...sources.map((s) => s.titleKey), "sec.format", "sec.createSend"];
      const secs = sources.map((s) => section(++n, s.titleKey, ...s.body));
      const secFmt = section(++n, "sec.format", ...fmt.body);
      const secCreate = section(++n, "sec.createSend", ...create.body);
      const steps = [...secs, secFmt, secCreate];
      const stepReady = [...sources.map((s) => s.ready), () => fmt.ready, () => create.hasResult];
      let step = 0;
      const backBtn = tr(h("button", { class: "sec", onclick: () => go(step - 1) }), "textContent", "nav.back");
      const stepLbl = h("span", { class: "muted" });
      const nextBtn = tr(h("button", { class: "act", onclick: () => go(step + 1) }), "textContent", "nav.next");
      const closeWsBtn = tr(h("button", { class: "close", textContent: "×", onclick: () => close() }), "title", "app.close");
      const wsHead = h("div", { class: "ws-head" },
        h("div", null, tr(h("h3"), "textContent", titleKey), tr(h("div", { class: "muted tabdesc" }), "textContent", descKey)),
        closeWsBtn);
      const wsBody = h("div", { class: "ws-body" }, ...steps);
      const wsFoot = h("div", { class: "ws-foot" }, backBtn, stepLbl, nextBtn);
      const el = h("div", { class: "workspace", style: "display:none" }, wsHead, wsBody, wsFoot);
      function canReach(idx) {
        for (let i = 0; i < idx; i++) if (!stepReady[i]()) return false;
        return true;
      }
      function go(idx) {
        if (G.busy) return;
        const next = Math.max(0, Math.min(steps.length - 1, idx));
        if (next !== step) { stop(); step = next; }
        form.refresh();
      }
      const form = {
        id, titleKey, stepTitles, el, create, stop, go, canReach,
        getStep: () => step,
        refresh() {
          steps.forEach((sec, i) => {
            sec.classList.remove("off");
            sec.style.display = i === step ? "" : "none";
          });
          backBtn.style.visibility = step > 0 ? "visible" : "hidden";
          backBtn.disabled = G.busy || step === 0;
          stepLbl.textContent = T("nav.step", { cur: step + 1, total: steps.length });
          nextBtn.style.visibility = step < steps.length - 1 ? "visible" : "hidden";
          nextBtn.disabled = G.busy || !stepReady[step]();
          fmt.refresh();
          create.refresh();
          if (G.refreshStepper) G.refreshStepper();
        },
        show(on) { el.style.display = on ? "" : "none"; if (on) { create.loadMeta(); if (onShow) onShow(); } else stop(); },
      };
      onLang(() => form.refresh());
      fmt.onUpdate = () => form.refresh();
      create.onUpdate = () => form.refresh();
      create.isActive = () => el.style.display !== "none";
      create.onSent = () => close(true);
      return form;
    }

    // ============================================================ pestaña 1: video con su sonido
    function videoForm() {
      const picker = makePicker("pick.video", "video/*,.mov,.mp4,.webm,.mkv", "pick.videoHint");
      const trimmer = makeTrimmer("video", "trim.hintVideo");
      const s = { file: null };
      const changed = () => form.refresh();
      const fmt = makeFormat({
        getParams: () => (s.file && trimmer.loaded ? {
          visual: { kind: "video", file: s.file, start: trimmer.start, dur: trimmer.len, crop: trimmer.crop },
          audio: { file: s.file, start: trimmer.start, dur: trimmer.len }, fit: "repetir",
        } : null),
      });
      picker.onPick(async (f) => {
        trimmer.stop();
        fmt.reset();
        form.create.clear();
        picker.setInfo("pick.reading", { name: f.name });
        await run("video", async () => {
          try {
            const meta = await WAAS.probeVideo(f);
            s.file = f;
            trimmer.load(f, meta);
            picker.setRaw(() => `${f.name} · ${fmtT(meta.duration)} · ${meta.width}×${meta.height}`);
            log("info", "ui:video-elegido", { nombre: f.name, tipo: f.type, bytes: f.size, ...meta });
          } catch (e) {
            log("error", "ui:video-error", e);
            picker.setInfo("pick.readErr", { msg: e.message });
            s.file = null;
            trimmer.clear();
          }
        });
        changed();
        if (s.file && form.getStep() === 0) form.go(1);
      });
      trimmer.onChange(changed);
      const form = makeForm({
        id: "video", titleKey: "tab.video",
        descKey: "tab.video.desc",
        sources: [
          { titleKey: "sec.video", body: [picker.el], ready: () => !!s.file },
          { titleKey: "sec.trim", body: [trimmer.el], ready: () => trimmer.loaded, enabled: () => trimmer.loaded },
        ],
        fmt, getBase: () => baseName(s.file), stop: () => trimmer.stop(),
      });
      return form;
    }

    // ============================================================ pestaña 2: imagen + audio
    function imageForm() {
      const picker = makePicker("pick.image", "image/*", "pick.imageHint");
      const thumb = h("img", { class: "thumb", alt: "", style: "display:none" });
      const animNote = tr(h("div", { class: "note", style: "display:none" }), "textContent", "pick.animNote");
      const s = { file: null, url: null };
      const changed = () => form.refresh();
      const audio = makeAudioSource(changed);
      const fmt = makeFormat({
        grid: false, sync: false, still: true,
        getParams: () => (s.file && audio.ready ? { visual: { kind: "image", file: s.file }, audio: audio.params, fit: "repetir" } : null),
      });
      picker.onPick(async (f) => {
        form.create.clear();
        picker.setInfo("pick.reading", { name: f.name });
        await run("imagen", async () => {
          try {
            const meta = await WAAS.probeImage(f);
            s.file = f;
            if (s.url) URL.revokeObjectURL(s.url);
            s.url = URL.createObjectURL(f);
            thumb.src = s.url; thumb.style.display = "";
            animNote.style.display = meta.animated ? "" : "none";
            picker.setRaw(() => `${f.name} · ${meta.width}×${meta.height}`);
            log("info", "ui:imagen-elegida", { nombre: f.name, tipo: f.type, bytes: f.size, ...meta });
          } catch (e) {
            log("error", "ui:imagen-error", e);
            picker.setInfo("pick.readErr", { msg: e.message });
            s.file = null; thumb.style.display = "none"; animNote.style.display = "none";
          }
        });
        changed();
      });
      const form = makeForm({
        id: "imagen", titleKey: "tab.image",
        descKey: "tab.image.desc",
        sources: [
          { titleKey: "sec.image", body: [picker.el, thumb, animNote], ready: () => !!s.file },
          { titleKey: "sec.audio", body: audio.els, ready: () => audio.ready },
        ],
        fmt, getBase: () => baseName(s.file), stop: () => audio.trimmer.stop(),
      });
      return form;
    }

    // ============================================================ pestaña 3: video o GIF + otro audio
    function mixForm() {
      const picker = makePicker("pick.mix", "video/*,image/gif,image/webp,image/apng,.gif,.mov,.mp4,.webm,.mkv", "pick.mixHint");
      const vTrim = makeTrimmer("video", "trim.hintMixVideo");
      vTrim.setMuted(true);
      const vWrap = h("div", { style: "display:none" }, vTrim.el);
      const gifImg = h("img", { class: "thumb", alt: "", style: "display:none" });
      const s = { file: null, kind: null, gif: null, url: null };
      const changed = () => { updateSummary(); form.refresh(); };
      const audio = makeAudioSource(changed);

      const FIT_KEY = "waas-ajuste-duracion-v2";
      const fitSel = h("select", null,
        tr(h("option", { value: "independiente" }), "textContent", "mix.fitIndependent"),
        tr(h("option", { value: "repetir" }), "textContent", "mix.fitRepeat"),
        tr(h("option", { value: "congelar" }), "textContent", "mix.fitFreeze"));
      fitSel.value = store.get(FIT_KEY, "independiente");
      fitSel.addEventListener("change", () => { store.set(FIT_KEY, fitSel.value); changed(); });
      const summary = h("div", { class: "summary" });
      const fitRow = h("div", null, h("div", { class: "row" }, tr(h("span"), "textContent", "mix.fitLabel"), fitSel));
      const testBtn = tr(h("button", { class: "sec" }), "textContent", "mix.testTogether");
      const vDur = () => (s.kind === "gif" ? s.gif.duration : vTrim.len);

      function updateSummary() {
        summary.textContent = "";
        if (!s.file || !audio.ready) { summary.append(T("mix.needBoth")); fitRow.style.display = "none"; return; }
        const v = vDur(), a = audio.params.dur;
        const same = Math.abs(v - a) < 0.05;
        fitRow.style.display = same ? "none" : "";
        if (same) { summary.append(T("mix.sameDur", { dur: fmtT(a) })); return; }
        const fit = fitSel.value;
        let txt = T("mix.summaryHead", { v: fmtT(v), a: fmtT(a) });
        if (fit === "independiente") txt += T("mix.summaryIndep");
        else if (v > a) txt += T("mix.summaryCut", { a: fmtT(a) });
        else if (fit === "repetir") {
          txt += T("mix.summaryRepeat", { a: fmtT(a), n: (a / v).toFixed(1) });
        } else txt += T("mix.summaryFreeze", { a: fmtT(a), v: fmtT(v) });
        summary.append(txt);
      }
      onLang(updateSummary);

      testBtn.addEventListener("click", () => {
        if (!s.file || !audio.ready) return;
        const a = audio.params;
        if (s.kind === "gif") { const u = gifImg.src; gifImg.src = ""; gifImg.src = u; }
        else vTrim.play(vTrim.start, vTrim.end, true);
        audio.trimmer.play(a.start, a.start + a.dur, false);
      });

      const fmt = makeFormat({
        extras: [summary, fitRow, h("div", { class: "row" }, testBtn, tr(h("span", { class: "muted" }), "textContent", "mix.previewHint"))],
        getParams: () => {
          if (!s.file || !audio.ready) return null;
          const visual = s.kind === "gif" ? { kind: "gif", file: s.file, start: 0, dur: s.gif.duration } : { kind: "video", file: s.file, start: vTrim.start, dur: vTrim.len, crop: vTrim.crop };
          return { visual, audio: audio.params, fit: fitSel.value };
        },
      });

      picker.onPick(async (f) => {
        vTrim.stop();
        fmt.reset();
        form.create.clear();
        picker.setInfo("pick.reading", { name: f.name });
        await run("animacion", async () => {
          try {
            if (s.url) { URL.revokeObjectURL(s.url); s.url = null; }
            if (WAAS.isAnimationFile(f) || (f.type || "").startsWith("image/")) {
              const g = await WAAS.probeAnimation(f);
              if (!g.animated) throw new Error(T("pick.staticGifErr"));
              s.file = f; s.kind = "gif"; s.gif = g;
              s.url = URL.createObjectURL(f);
              gifImg.src = s.url; gifImg.style.display = ""; vWrap.style.display = "none";
              vTrim.clear();
              picker.setInfo("pick.gifInfo", { name: f.name, dur: fmtT(g.duration), frames: g.frames, w: g.width, h: g.height });
              log("info", "ui:gif-elegido", { nombre: f.name, tipo: f.type, bytes: f.size, cuadros: g.frames, duracion: g.duration, ancho: g.width, alto: g.height });
            } else {
              const meta = await WAAS.probeVideo(f);
              s.file = f; s.kind = "video"; s.gif = null;
              vTrim.load(f, meta);
              vWrap.style.display = ""; gifImg.style.display = "none";
              picker.setRaw(() => `${f.name} · ${fmtT(meta.duration)} · ${meta.width}×${meta.height}`);
              log("info", "ui:video-elegido", { nombre: f.name, tipo: f.type, bytes: f.size, sinSuAudio: true, ...meta });
            }
          } catch (e) {
            log("error", "ui:animacion-error", e);
            picker.setInfo("pick.useErr", { msg: e.message });
            s.file = null; s.kind = null; s.gif = null;
            vTrim.clear(); vWrap.style.display = "none"; gifImg.style.display = "none";
          }
        });
        changed();
      });
      vTrim.onChange(changed);
      updateSummary();

      const form = makeForm({
        id: "mezcla", titleKey: "tab.mix",
        descKey: "tab.mix.desc",
        sources: [
          { titleKey: "sec.animation", body: [picker.el, vWrap, gifImg], ready: () => !!s.file },
          { titleKey: "sec.audio", body: audio.els, ready: () => audio.ready },
        ],
        fmt, getBase: () => baseName(s.file),
        stop: () => { vTrim.stop(); audio.trimmer.stop(); },
      });
      return form;
    }

    // ============================================================ panel
    G.forms = [videoForm(), imageForm(), mixForm()];
    const TAB_KEY = "waas-pestana";
    let active = Math.max(0, G.forms.findIndex((f) => f.id === store.get(TAB_KEY, "video")));
    const tabBtns = G.forms.map((f, i) => tr(h("button", { onclick: () => selectTab(i) }), "textContent", f.titleKey));
    const stepperEl = h("div", { class: "stepper" });
    G.refreshStepper = () => {
      const f = G.forms[active];
      const cur = f.getStep();
      stepperEl.replaceChildren(...f.stepTitles.map((k, idx) => h("button", {
        class: idx === cur ? "cur" : "",
        disabled: G.busy || !f.canReach(idx),
        onclick: () => f.go(idx),
      }, h("span", { class: "dot" }, String(idx + 1)), h("span", null, T(k)))));
    };
    onLang(() => { if (G.refreshStepper) G.refreshStepper(); });
    function selectTab(i) {
      if (G.busy) return;
      active = i;
      store.set(TAB_KEY, G.forms[i].id);
      G.forms.forEach((f, j) => f.show(j === i));
      G.refreshTabs();
      G.forms[i].refresh();
      log("info", "ui:pestana", { pestana: G.forms[i].id });
    }
    G.refreshTabs = () => tabBtns.forEach((b, i) => { b.classList.toggle("on", i === active); b.disabled = G.busy && i !== active; });

    const logBox = h("div", { class: "logbox" });
    const tools = h("details", { class: "sb-tools" }, tr(h("summary"), "textContent", "tools.summary"),
      h("div", { class: "row", style: "margin-top:8px" },
        tr(h("button", { class: "sec", onclick: () => WAAS.wa.diagnose().catch((e) => log("error", "diagnostico:error", e)) }), "textContent", "tools.diagnose"),
        tr(h("button", { class: "sec", onclick: () => saveLog().catch((e) => log("error", "registro:error", e)) }), "textContent", "tools.saveLog"),
        tr(h("button", { class: "sec", onclick: () => window.postMessage({ __waas: "openLog" }, location.origin) }), "textContent", "tools.openLog")),
      logBox);

    const sidebar = h("aside", { class: "sidebar" },
      h("div", { class: "brand" }, tr(h("h2"), "textContent", "app.title"), tr(h("div", { class: "muted" }), "textContent", "app.subtitle", () => ({ version: WAAS.VERSION }))),
      h("nav", { class: "tabs" }, tabBtns),
      stepperEl,
      tools);
    const panel = h("div", { class: "panel" }, sidebar, G.forms.map((f) => f.el));
    const overlay = h("div", { class: "overlay", style: "display:none" }, panel);
    root.append(overlay);

    const showEntry = (e) => {
      logBox.append(h("div", { class: e.level === "error" ? "e" : e.level === "warn" ? "w" : "" },
        e.ts.slice(11, 19) + " " + e.event + (e.data != null ? " " + JSON.stringify(e.data).slice(0, 260) : "")));
      while (logBox.childNodes.length > 200) logBox.firstChild.remove();
      logBox.scrollTop = logBox.scrollHeight;
    };
    WAAS.entries.slice(-30).forEach(showEntry);
    WAAS.onLog(showEntry);

    const open = () => {
      panel.classList.toggle("dark", isDark());
      overlay.style.display = "";
      G.forms[active].show(true);
      log("info", "ui:abrir", null);
    };
    function close(force) {
      if (G.busy && force !== true) return;
      G.forms.forEach((f) => f.stop());
      overlay.style.display = "none";
    }
    const toggle = () => (overlay.style.display === "none" ? open() : close());
    window.addEventListener("message", (ev) => {
      if (ev.source === window && ev.data && ev.data.__waas === "togglePanel") toggle();
    });
    WAAS.togglePanel = toggle;
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

    selectTab(active);
    log("info", "ui:montada", null);
    window.postMessage({ __waas: "uiReady" }, location.origin);
  }

  WAAS.mountUI = mount;
})();
