const $ = (id) => document.getElementById(id);
const T = (k, vars) => (window.WAAS && WAAS.t ? WAAS.t(k, vars) : k);
let onlyErrors = false;
let entries = [];

document.title = T("log.title");
$("title").textContent = T("log.title");
$("desc").textContent = T("log.desc");
$("summary").textContent = T("log.loading");
$("dl").textContent = T("log.download");
$("copy").textContent = T("log.copy");
$("errors").textContent = T("log.onlyErrors");
$("clear").textContent = T("log.clear");

function render() {
  const box = $("log");
  const frag = document.createDocumentFragment();
  const list = (onlyErrors ? entries.filter((e) => e.level !== "info") : entries).slice(-2000);
  for (const e of list) {
    const div = document.createElement("div");
    div.className = e.level === "error" ? "e" : e.level === "warn" ? "w" : "";
    div.textContent = `${e.ts.replace("T", " ").slice(0, 19)} [${e.level}] ${e.event}${e.data != null ? " " + JSON.stringify(e.data) : ""}`;
    frag.append(div);
  }
  box.replaceChildren(frag);
  box.scrollTop = box.scrollHeight;
  let errs = 0, warns = 0;
  const sessions = new Set();
  for (const e of entries) {
    if (e.level === "error") errs++;
    else if (e.level === "warn") warns++;
    sessions.add(e.session);
  }
  $("summary").textContent = T("log.summary", { total: entries.length, errs, warns, sessions: sessions.size });
}

function load() {
  chrome.storage.local.get({ log: [] }, (res) => {
    entries = res.log || [];
    render();
  });
}

$("dl").addEventListener("click", () => {
  const content = JSON.stringify({ exported: new Date().toISOString(), version: chrome.runtime.getManifest().version, ua: navigator.userAgent, entries }, null, 1);
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  a.href = url;
  a.download = "audker-log-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});
$("copy").addEventListener("click", async () => {
  await navigator.clipboard.writeText(JSON.stringify(entries, null, 1));
  $("copy").textContent = T("log.copied");
  setTimeout(() => ($("copy").textContent = T("log.copy")), 1500);
});
$("errors").addEventListener("click", () => {
  onlyErrors = !onlyErrors;
  $("errors").textContent = onlyErrors ? T("log.showAll") : T("log.onlyErrors");
  render();
});
$("clear").addEventListener("click", () => {
  if (!confirm(T("log.clearConfirm"))) return;
  chrome.storage.local.set({ log: [] }, load);
});
chrome.storage.onChanged.addListener((changes) => {
  if (changes.log) { entries = changes.log.newValue || []; render(); }
});
load();
