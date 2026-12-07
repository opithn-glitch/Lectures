"use strict";
const DATA_URL = "lectures.json";
let subjects = [];

const $ = (id) => document.getElementById(id);
const el = {
  status: $("status"), statusText: $("statusText"),
  subjectsCount: $("subjectsCount"), lecturesCount: $("lecturesCount"),
  list: $("subjects"), empty: $("empty"), search: $("searchInput"), refresh: $("refreshBtn"),
  viewer: $("viewer"), frame: $("pdfFrame"), title: $("viewerTitle"), subj: $("viewerSubject"),
  download: $("downloadBtn"), open: $("openBtn"), close: $("closeBtn")
};

function setStatus(type, text) {
  el.status.className = "status " + type;
  el.statusText.textContent = text;
}

function isValidPath(p) {
  if (typeof p !== "string") return false;
  p = p.trim();
  if (!p) return false;
  if (p.startsWith("/") || p.startsWith("\\") || /^[a-zA-Z]+:/.test(p)) return false;
  if (p.split(/[\\/]/).includes("..")) return false;
  return p.toLowerCase().endsWith(".pdf");
}

function encodePath(p) {
  return p.trim().split("/").map(encodeURIComponent).join("/");
}

function validate(json) {
  if (!json || typeof json !== "object" || !Array.isArray(json.subjects)) {
    throw new Error("بنية JSON غير صحيحة");
  }
  return json.subjects
    .filter((s) => s && typeof s.name === "string" && s.name.trim() && Array.isArray(s.files))
    .map((s) => ({
      id: String(s.id || s.name),
      name: s.name.trim(),
      files: s.files.filter((f) => f && typeof f.name === "string" && f.name.trim() && isValidPath(f.path))
    }));
}

async function loadLibrary() {
  setStatus("", "جاري التحميل...");
  try {
    const res = await fetch(DATA_URL + "?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    subjects = validate(await res.json());
    setStatus("ok", "المكتبة متصلة");
  } catch (err) {
    console.error(err);
    subjects = [];
    setStatus("err", "تعذر تحميل المكتبة");
  }
  updateStats();
  render();
}

function updateStats() {
  el.subjectsCount.textContent = subjects.length;
  el.lecturesCount.textContent = subjects.reduce((n, s) => n + s.files.length, 0);
}

function render() {
  const q = el.search.value.trim().toLowerCase();
  el.list.innerHTML = "";
  let shown = 0;

  subjects.forEach((s) => {
    const subjectMatch = s.name.toLowerCase().includes(q);
    const files = s.files.filter((f) => !q || subjectMatch || f.name.toLowerCase().includes(q));
    if (!files.length) return;
    shown++;

    const box = document.createElement("div");
    box.className = "subject";

    const head = document.createElement("div");
    head.className = "subject-head";
    const h = document.createElement("h3");
    h.textContent = "📘 " + s.name;
    const b = document.createElement("span");
    b.className = "badge";
    b.textContent = files.length + " محاضرة";
    head.append(h, b);
    box.appendChild(head);

    files.forEach((f) => {
      const row = document.createElement("div");
      row.className = "lecture";
      const name = document.createElement("span");
      name.textContent = "📄 " + f.name;
      const acts = document.createElement("div");
      acts.className = "lecture-actions";

      const view = document.createElement("button");
      view.type = "button";
      view.className = "btn primary";
      view.textContent = "معاينة";
      view.addEventListener("click", () => openViewer(s, f));

      const dl = document.createElement("a");
      dl.className = "btn";
      dl.textContent = "تحميل";
      dl.href = encodePath(f.path);
      dl.setAttribute("download", "");

      acts.append(view, dl);
      row.append(name, acts);
      box.appendChild(row);
    });
    el.list.appendChild(box);
  });
  el.empty.hidden = shown > 0;
}

function openViewer(subject, file) {
  const url = encodePath(file.path);
  el.title.textContent = file.name;
  el.subj.textContent = subject.name;
  el.frame.src = url;
  el.download.href = url;
  el.download.setAttribute("download", file.path.split("/").pop());
  el.open.href = url;
  el.viewer.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeViewer() {
  el.viewer.hidden = true;
  el.frame.src = "about:blank";
  document.body.style.overflow = "";
}

el.search.addEventListener("input", render);
el.refresh.addEventListener("click", loadLibrary);
el.close.addEventListener("click", closeViewer);
el.viewer.addEventListener("click", (e) => { if (e.target === el.viewer) closeViewer(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !el.viewer.hidden) closeViewer(); });

loadLibrary();
