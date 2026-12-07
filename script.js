"use strict";

/*
  CYBERACADEMY
  لا يستخدم GitHub API من المتصفح.
  يقرأ lectures-index.json الذي ينشئه GitHub Actions.
*/

const CONFIG = {
  OWNER: "opithn-glitch",
  REPO: "Lectures",
  BRANCH: "main",
  INDEX_URL: "./lectures-index.json"
};

const SUBJECTS = [
  { name: "حقوق الإنسان", folder: "human-rights", icon: "fa-scale-balanced", description: "محاضرات حقوق الإنسان" },
  { name: "نظم المعلومات", folder: "information-systems", icon: "fa-database", description: "محاضرات نظم المعلومات" },
  { name: "برمجة", folder: "programming", icon: "fa-code", description: "محاضرات البرمجة" },
  { name: "رياضيات", folder: "mathematics", icon: "fa-calculator", description: "محاضرات الرياضيات" },
  { name: "أسس كهرباء", folder: "electrical-fundamentals", icon: "fa-bolt", description: "محاضرات أسس الكهرباء" },
  { name: "رسم", folder: "drawing", icon: "fa-pen-ruler", description: "محاضرات الرسم" }
];

const $ = id => document.getElementById(id);
const state = { index: null, currentSubject: null, currentFiles: [], toastTimer: null };

const el = {
  subjectsGrid: $("subjectsGrid"),
  subjectsSection: document.querySelector(".subjects-section"),
  lecturesSection: $("lecturesSection"),
  lecturesList: $("lecturesList"),
  subjectSearch: $("subjectSearch"),
  lectureSearch: $("lectureSearch"),
  filesCount: $("filesCount"),
  subjectsCount: $("subjectsCount"),
  connectionText: $("connectionText"),
  statusDot: $("statusDot"),
  currentSubjectName: $("currentSubjectName"),
  currentSubjectDescription: $("currentSubjectDescription"),
  currentSubjectIcon: $("currentSubjectIcon"),
  lectureCount: $("lectureCount"),
  previewModal: $("previewModal"),
  previewTitle: $("previewTitle"),
  pdfFrame: $("pdfFrame"),
  previewDownload: $("previewDownload"),
  toast: $("toast"),
  refreshButton: $("refreshButton"),
  backButton: $("backButton"),
  closePreview: $("closePreview")
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  el.subjectsCount.textContent = SUBJECTS.length;
  el.subjectSearch.addEventListener("input", filterSubjects);
  el.lectureSearch.addEventListener("input", filterLectures);
  el.refreshButton.addEventListener("click", refreshLibrary);
  el.backButton.addEventListener("click", backToSubjects);
  el.closePreview.addEventListener("click", closePreview);

  el.previewModal.addEventListener("click", event => {
    if (event.target === el.previewModal) closePreview();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closePreview();
  });

  renderSubjects();
  await refreshLibrary(false);
}

/* قراءة الفهرس الثابت بدلاً من GitHub API */
async function fetchIndex() {
  const url = `${CONFIG.INDEX_URL}?v=${Date.now()}`;
  const response = await fetch(url, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? "ملف الفهرس غير موجود بعد. تأكد من تشغيل GitHub Actions."
        : `تعذر تحميل الفهرس: HTTP ${response.status}`
    );
  }

  const data = await response.json();
  if (!data || !Array.isArray(data.files)) {
    throw new Error("صيغة lectures-index.json غير صحيحة.");
  }
  return data;
}

async function refreshLibrary(showMessage = true) {
  setConnection("جاري تحديث المكتبة...", "loading");
  el.refreshButton.disabled = true;

  try {
    state.index = await fetchIndex();
    renderSubjects();

    const total = state.index.files.length;
    el.filesCount.textContent = total;
    setConnection("المكتبة متصلة", "online");

    if (state.currentSubject) {
      await openSubject(state.currentSubject, false);
    }

    if (showMessage) showToast(`تم تحديث المكتبة: ${total} ملف PDF.`);
  } catch (error) {
    console.error(error);
    setConnection("تعذر تحميل الفهرس", "offline");
    el.filesCount.textContent = "—";

    el.subjectsGrid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠</div>
        <h3>تعذر تحميل فهرس المحاضرات</h3>
        <p>${escapeHTML(error.message)}</p>
        <p>بعد إضافة ملفات المشروع، شغّل سير GitHub Actions وانتظر اكتماله.</p>
        <button class="action-button" id="retryIndex">إعادة المحاولة</button>
      </div>`;
    $("retryIndex")?.addEventListener("click", () => refreshLibrary());
  } finally {
    el.refreshButton.disabled = false;
  }
}

function getSubjectFiles(folder) {
  if (!state.index) return [];
  return state.index.files
    .filter(file => file.subjectFolder === folder)
    .map(file => {
      const encodedPath = file.path.split("/").map(encodeURIComponent).join("/");
      const rawBase = `https://raw.githubusercontent.com/${CONFIG.OWNER}/${CONFIG.REPO}/${CONFIG.BRANCH}/${encodedPath}`;
      const downloadBase = `https://github.com/${CONFIG.OWNER}/${CONFIG.REPO}/raw/refs/heads/${CONFIG.BRANCH}/${encodedPath}?download=1`;
      return {
        ...file,
        previewUrl: rawBase,
        downloadUrl: downloadBase
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "ar", { numeric: true }));
}

function renderSubjects() {
  const query = (el.subjectSearch.value || "").trim().toLocaleLowerCase();
  const filtered = SUBJECTS.filter(subject =>
    `${subject.name} ${subject.description}`.toLocaleLowerCase().includes(query)
  );

  el.subjectsGrid.innerHTML = "";

  if (!filtered.length) {
    el.subjectsGrid.innerHTML = `<div class="empty-state">لا توجد مواد مطابقة للبحث.</div>`;
    return;
  }

  filtered.forEach(subject => {
    const count = getSubjectFiles(subject.folder).length;
    const card = document.createElement("button");
    card.type = "button";
    card.className = "subject-card";
    card.innerHTML = `
      <div class="subject-icon"><i class="fa-solid ${subject.icon}"></i></div>
      <h3>${escapeHTML(subject.name)}</h3>
      <p>${escapeHTML(subject.description)}</p>
      <div class="subject-footer">
        <span><i class="fa-solid fa-file-pdf"></i> ${count} محاضرة</span>
        <i class="fa-solid fa-arrow-left"></i>
      </div>`;
    card.addEventListener("click", () => openSubject(subject));
    el.subjectsGrid.appendChild(card);
  });
}

async function openSubject(subject, showLoading = true) {
  state.currentSubject = subject;
  el.subjectsSection.classList.add("hidden");
  el.lecturesSection.classList.remove("hidden");

  el.currentSubjectName.textContent = subject.name;
  el.currentSubjectDescription.textContent = subject.description;
  el.currentSubjectIcon.innerHTML = `<i class="fa-solid ${subject.icon}"></i>`;
  el.lectureSearch.value = "";

  if (showLoading) {
    el.lecturesList.innerHTML = `<div class="loading-card"><span class="loader"></span><p>جاري تجهيز المحاضرات...</p></div>`;
  }

  state.currentFiles = getSubjectFiles(subject.folder);
  renderLectures(state.currentFiles);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderLectures(files) {
  el.lecturesList.innerHTML = "";
  el.lectureCount.textContent = `${files.length} محاضرة`;

  if (!files.length) {
    el.lecturesList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📂</div>
        <h3>لا توجد محاضرات حالياً</h3>
        <p>عند رفع ملف PDF داخل مجلد هذه المادة سيظهر هنا بعد اكتمال GitHub Actions.</p>
      </div>`;
    return;
  }

  files.forEach(file => {
    const item = document.createElement("article");
    item.className = "lecture-item";

    const info = document.createElement("div");
    info.className = "lecture-info";
    const icon = document.createElement("div");
    icon.className = "pdf-icon";
    icon.innerHTML = `<i class="fa-solid fa-file-pdf"></i>`;

    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = file.name; // الاسم الأصلي كما في GitHub
    const size = document.createElement("p");
    size.textContent = formatFileSize(file.size);
    details.append(title, size);
    info.append(icon, details);

    const actions = document.createElement("div");
    actions.className = "lecture-actions";

    const preview = document.createElement("button");
    preview.type = "button";
    preview.className = "action-button";
    preview.innerHTML = `<i class="fa-solid fa-eye"></i> معاينة`;
    preview.addEventListener("click", () => previewLecture(file));

    const download = document.createElement("a");
    download.className = "action-button download-button";
    download.href = file.downloadUrl;
    download.target = "_blank";
    download.rel = "noopener";
    download.innerHTML = `<i class="fa-solid fa-download"></i> تحميل`;
    download.setAttribute("aria-label", `تحميل ${file.name}`);

    actions.append(preview, download);
    item.append(info, actions);
    el.lecturesList.appendChild(item);
  });
}

function previewLecture(file) {
  if (!file.previewUrl) {
    showToast("رابط معاينة الملف غير متوفر.");
    return;
  }
  el.previewTitle.textContent = file.name;
  el.pdfFrame.src = file.previewUrl;
  el.previewDownload.href = file.downloadUrl;
  el.previewDownload.target = "_blank";
  el.previewDownload.rel = "noopener";
  el.previewDownload.setAttribute("aria-label", `تحميل ${file.name}`);
  el.previewModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closePreview() {
  el.previewModal.classList.add("hidden");
  el.pdfFrame.src = "about:blank";
  document.body.style.overflow = "";
}

function backToSubjects() {
  state.currentSubject = null;
  state.currentFiles = [];
  el.lecturesSection.classList.add("hidden");
  el.subjectsSection.classList.remove("hidden");
  window.scrollTo({ top: el.subjectsSection.offsetTop - 30, behavior: "smooth" });
}

function filterSubjects() {
  renderSubjects();
}

function filterLectures() {
  const query = el.lectureSearch.value.trim().toLocaleLowerCase();
  const filtered = state.currentFiles.filter(file =>
    file.name.toLocaleLowerCase().includes(query)
  );
  renderLectures(filtered);
}

function setConnection(message, status) {
  el.connectionText.textContent = message;
  el.statusDot.className = `status-dot ${status}`;
}

function formatFileSize(bytes) {
  if (!Number.isFinite(Number(bytes)) || Number(bytes) <= 0) return "الحجم غير معروف";
  const units = ["B", "KB", "MB", "GB"];
  let size = Number(bytes);
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit++;
  }
  return `${size.toFixed(2)} ${units[unit]}`;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.toast.classList.remove("show"), 3200);
}
