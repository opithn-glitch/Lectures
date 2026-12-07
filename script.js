"use strict";

/* =====================================
   GITHUB CONFIGURATION
===================================== */

const CONFIG = {

    OWNER: "YOUR_GITHUB_USERNAME",

    REPO: "CyberAcademy",

    BRANCH: "main",

    ROOT: "lectures"

};


/* =====================================
   SUBJECTS
===================================== */

const SUBJECTS = [

    {
        name: "حقوق الإنسان",
        folder: "human-rights",
        icon: "fa-scale-balanced",
        description: "محاضرات حقوق الإنسان"
    },

    {
        name: "نظم المعلومات",
        folder: "information-systems",
        icon: "fa-database",
        description: "محاضرات نظم المعلومات"
    },

    {
        name: "برمجة",
        folder: "programming",
        icon: "fa-code",
        description: "محاضرات البرمجة"
    },

    {
        name: "رياضيات",
        folder: "mathematics",
        icon: "fa-calculator",
        description: "محاضرات الرياضيات"
    },

    {
        name: "أسس كهرباء",
        folder: "electrical-fundamentals",
        icon: "fa-bolt",
        description: "محاضرات أسس الكهرباء"
    },

    {
        name: "رسم",
        folder: "drawing",
        icon: "fa-pen-ruler",
        description: "محاضرات الرسم"
    }

];


/* =====================================
   GLOBAL VARIABLES
===================================== */

let currentSubject = null;

let currentFiles = [];

let toastTimer = null;

const subjectCache = new Map();


/* =====================================
   ELEMENTS
===================================== */

const elements = {

    subjectsGrid:
        document.getElementById("subjectsGrid"),

    lecturesSection:
        document.getElementById("lecturesSection"),

    subjectsSection:
        document.querySelector(".subjects-section"),

    lecturesList:
        document.getElementById("lecturesList"),

    subjectSearch:
        document.getElementById("subjectSearch"),

    lectureSearch:
        document.getElementById("lectureSearch"),

    filesCount:
        document.getElementById("filesCount"),

    subjectsCount:
        document.getElementById("subjectsCount"),

    connectionText:
        document.getElementById("connectionText"),

    currentSubjectName:
        document.getElementById("currentSubjectName"),

    currentSubjectDescription:
        document.getElementById("currentSubjectDescription"),

    currentSubjectIcon:
        document.getElementById("currentSubjectIcon"),

    lectureCount:
        document.getElementById("lectureCount"),

    previewModal:
        document.getElementById("previewModal"),

    previewTitle:
        document.getElementById("previewTitle"),

    pdfFrame:
        document.getElementById("pdfFrame"),

    previewDownload:
        document.getElementById("previewDownload"),

    toast:
        document.getElementById("toast")

};


/* =====================================
   INITIALIZATION
===================================== */

document.addEventListener("DOMContentLoaded", () => {

    elements.subjectsCount.textContent =
        SUBJECTS.length;

    renderSubjects(SUBJECTS);

    loadAllSubjects();

    elements.subjectSearch.addEventListener(
        "input",
        filterSubjects
    );

    elements.lectureSearch.addEventListener(
        "input",
        filterLectures
    );

});


/* =====================================
   GITHUB API
===================================== */

async function getGitHubFiles(folder) {

    const path =
        `${CONFIG.ROOT}/${folder}`;

    const url =
        `https://api.github.com/repos/` +
        `${CONFIG.OWNER}/${CONFIG.REPO}/contents/` +
        `${path}?ref=${encodeURIComponent(CONFIG.BRANCH)}`;

    const response = await fetch(url, {

        method: "GET",

        headers: {
            "Accept": "application/vnd.github+json"
        }

    });

    if (response.status === 404) {

        return [];

    }

    if (response.status === 403) {

        throw new Error(
            "تم تجاوز الحد المسموح لطلبات GitHub API."
        );

    }

    if (!response.ok) {

        throw new Error(
            `GitHub API Error: ${response.status}`
        );

    }

    const data = await response.json();

    if (!Array.isArray(data)) {

        return [];

    }

    return data

        .filter(file => {

            return file.type === "file" &&
                   file.name.toLowerCase().endsWith(".pdf");

        })

        .map(file => ({

            name: file.name,

            size: file.size,

            downloadUrl: file.download_url,

            htmlUrl: file.html_url,

            path: file.path,

            sha: file.sha

        }))

        .sort((a, b) =>

            a.name.localeCompare(
                b.name,
                "ar",
                { numeric: true }
            )

        );

}


/* =====================================
   LOAD ALL SUBJECTS
===================================== */

async function loadAllSubjects() {

    setConnectionStatus("جاري الاتصال...");

    let totalFiles = 0;

    let successfulRequests = 0;

    for (const subject of SUBJECTS) {

        try {

            const files =
                await getGitHubFiles(subject.folder);

            subjectCache.set(
                subject.folder,
                files
            );

            totalFiles += files.length;

            successfulRequests++;

        } catch (error) {

            console.error(
                subject.name,
                error
            );

            subjectCache.set(
                subject.folder,
                []
            );

        }

    }

    elements.filesCount.textContent =
        totalFiles;

    renderSubjects(SUBJECTS);

    if (successfulRequests === SUBJECTS.length) {

        setConnectionStatus("المكتبة متصلة");

    } else if (successfulRequests > 0) {

        setConnectionStatus("اتصال جزئي");

    } else {

        setConnectionStatus("تعذر الاتصال");

        showToast(
            "تعذر الاتصال بـ GitHub. تحقق من إعدادات المستودع."
        );

    }

}


/* =====================================
   RENDER SUBJECTS
===================================== */

function renderSubjects(subjects) {

    elements.subjectsGrid.innerHTML = "";

    if (!subjects.length) {

        elements.subjectsGrid.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-magnifying-glass"></i>
                لا توجد مواد مطابقة للبحث.
            </div>
        `;

        return;

    }

    subjects.forEach(subject => {

        const files =
            subjectCache.get(subject.folder) || [];

        const card =
            document.createElement("div");

        card.className = "subject-card";

        card.innerHTML = `

            <div class="subject-icon">
                <i class="fa-solid ${subject.icon}"></i>
            </div>

            <h3>${escapeHTML(subject.name)}</h3>

            <p>${escapeHTML(subject.description)}</p>

            <div class="subject-footer">

                <span>
                    <i class="fa-solid fa-file-pdf"></i>
                    ${files.length} محاضرة
                </span>

                <i class="fa-solid fa-arrow-left"></i>

            </div>

        `;

        card.addEventListener("click", () => {

            openSubject(subject);

        });

        elements.subjectsGrid.appendChild(card);

    });

}


/* =====================================
   OPEN SUBJECT
===================================== */

async function openSubject(subject) {

    currentSubject = subject;

    elements.subjectsSection.classList.add("hidden");

    elements.lecturesSection.classList.remove("hidden");

    elements.currentSubjectName.textContent =
        subject.name;

    elements.currentSubjectDescription.textContent =
        subject.description;

    elements.currentSubjectIcon.innerHTML = `
        <i class="fa-solid ${subject.icon}"></i>
    `;

    elements.lecturesList.innerHTML = `
        <div class="loading-card">
            <div class="loader"></div>
            <p>جاري تحميل المحاضرات...</p>
        </div>
    `;

    elements.lectureSearch.value = "";

    window.scrollTo({

        top: 0,

        behavior: "smooth"

    });

    try {

        const files =
            await getGitHubFiles(subject.folder);

        currentFiles = files;

        subjectCache.set(
            subject.folder,
            files
        );

        renderLectures(files);

        renderSubjects(SUBJECTS);

        updateTotalFiles();

    } catch (error) {

        console.error(error);

        elements.lecturesList.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-triangle-exclamation"></i>
                <p>تعذر تحميل ملفات هذه المادة.</p>
                <p>${escapeHTML(error.message)}</p>
            </div>
        `;

    }

}


/* =====================================
   RENDER LECTURES
===================================== */

function renderLectures(files) {

    elements.lecturesList.innerHTML = "";

    elements.lectureCount.textContent =
        `${files.length} محاضرة`;

    if (!files.length) {

        elements.lecturesList.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-folder-open"></i>
                <h3>لا توجد محاضرات حالياً</h3>
                <p>سيتم عرض الملفات تلقائياً عند إضافتها إلى GitHub.</p>
            </div>
        `;

        return;

    }

    files.forEach(file => {

        const item =
            document.createElement("div");

        item.className = "lecture-item";

        const info =
            document.createElement("div");

        info.className = "lecture-info";

        const icon =
            document.createElement("div");

        icon.className = "pdf-icon";

        icon.innerHTML = `
            <i class="fa-solid fa-file-pdf"></i>
        `;

        const textContainer =
            document.createElement("div");

        const title =
            document.createElement("h3");

        /*
          اسم الملف الأصلي كما هو
        */

        title.textContent = file.name;

        const size =
            document.createElement("p");

        size.textContent =
            formatFileSize(file.size);

        textContainer.appendChild(title);

        textContainer.appendChild(size);

        info.appendChild(icon);

        info.appendChild(textContainer);

        const actions =
            document.createElement("div");

        actions.className = "lecture-actions";

        const previewButton =
            document.createElement("button");

        previewButton.className = "action-button";

        previewButton.innerHTML = `
            <i class="fa-solid fa-eye"></i>
            معاينة
        `;

        previewButton.addEventListener("click", () => {

            previewLecture(file);

        });

        const downloadButton =
            document.createElement("button");

        downloadButton.className =
            "action-button download-button";

        downloadButton.innerHTML = `
            <i class="fa-solid fa-download"></i>
            تحميل
        `;

        downloadButton.addEventListener("click", () => {

            downloadLecture(file);

        });

        actions.appendChild(previewButton);

        actions.appendChild(downloadButton);

        item.appendChild(info);

        item.appendChild(actions);

        elements.lecturesList.appendChild(item);

    });

}


/* =====================================
   PREVIEW PDF
===================================== */

function previewLecture(file) {

    if (!file.downloadUrl) {

        showToast("رابط الملف غير متوفر.");

        return;

    }

    elements.previewTitle.textContent =
        file.name;

    elements.pdfFrame.src =
        file.downloadUrl;

    elements.previewDownload.href =
        file.htmlUrl || file.downloadUrl;

    elements.previewDownload.setAttribute(
        "aria-label",
        `تحميل ${file.name}`
    );

    elements.previewModal.classList.remove("hidden");

    document.body.style.overflow = "hidden";

}


/* =====================================
   CLOSE PREVIEW
===================================== */

function closePreview() {

    elements.previewModal.classList.add("hidden");

    elements.pdfFrame.src = "about:blank";

    document.body.style.overflow = "";

}


elements.previewModal.addEventListener(
    "click",
    event => {

        if (event.target === elements.previewModal) {

            closePreview();

        }

    }
);


document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        closePreview();

    }

});


/* =====================================
   DOWNLOAD PDF
===================================== */

async function downloadLecture(file) {

    const downloadUrl = file.downloadUrl;

    if (!downloadUrl) {

        showToast("رابط التحميل غير متوفر.");

        return;

    }

    showToast("جاري تجهيز الملف...");

    try {

        const response =
            await fetch(downloadUrl);

        if (!response.ok) {

            throw new Error("Download failed");

        }

        const blob =
            await response.blob();

        const objectUrl =
            URL.createObjectURL(blob);

        const link =
            document.createElement("a");

        link.href = objectUrl;

        /*
          الاحتفاظ باسم الملف الأصلي
        */

        link.download = file.name;

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(() => {

            URL.revokeObjectURL(objectUrl);

        }, 30000);

        showToast("بدأ تحميل المحاضرة بنجاح.");

    } catch (error) {

        console.error(error);

        /*
          بديل إذا فشل التحميل المباشر
        */

        window.open(
            downloadUrl,
            "_blank",
            "noopener"
        );

        showToast(
            "تعذر التنزيل المباشر. تم فتح رابط الملف."
        );

    }

}


/* =====================================
   SEARCH SUBJECTS
===================================== */

function filterSubjects() {

    const query =
        elements.subjectSearch.value
            .trim()
            .toLowerCase();

    const filtered =
        SUBJECTS.filter(subject => {

            return subject.name
                .toLowerCase()
                .includes(query);

        });

    renderSubjects(filtered);

}


/* =====================================
   SEARCH LECTURES
===================================== */

function filterLectures() {

    const query =
        elements.lectureSearch.value
            .trim()
            .toLowerCase();

    const filtered =
        currentFiles.filter(file => {

            return file.name
                .toLowerCase()
                .includes(query);

        });

    renderLectures(filtered);

}


/* =====================================
   BACK TO SUBJECTS
===================================== */

function backToSubjects() {

    elements.lecturesSection.classList.add("hidden");

    elements.subjectsSection.classList.remove("hidden");

    currentSubject = null;

    currentFiles = [];

    window.scrollTo({

        top: elements.subjectsSection.offsetTop - 100,

        behavior: "smooth"

    });

}


/* =====================================
   REFRESH LIBRARY
===================================== */

async function refreshLibrary() {

    showToast("جاري تحديث المكتبة...");

    subjectCache.clear();

    await loadAllSubjects();

    if (currentSubject) {

        await openSubject(currentSubject);

    }

    showToast("تم تحديث المكتبة.");

}


/* =====================================
   UPDATE TOTAL FILES
===================================== */

function updateTotalFiles() {

    let total = 0;

    subjectCache.forEach(files => {

        total += files.length;

    });

    elements.filesCount.textContent =
        total;

}


/* =====================================
   CONNECTION STATUS
===================================== */

function setConnectionStatus(message) {

    elements.connectionText.textContent =
        message;

}


/* =====================================
   FILE SIZE
===================================== */

function formatFileSize(bytes) {

    if (!bytes || bytes <= 0) {

        return "الحجم غير معروف";

    }

    const units = [
        "B",
        "KB",
        "MB",
        "GB"
    ];

    let size = bytes;

    let index = 0;

    while (size >= 1024 && index < units.length - 1) {

        size /= 1024;

        index++;

    }

    return `${size.toFixed(2)} ${units[index]}`;

}


/* =====================================
   HTML ESCAPE
===================================== */

function escapeHTML(value) {

    return String(value).replace(
        /[&<>"']/g,
        character => {

            const entities = {

                "&": "&amp;",

                "<": "&lt;",

                ">": "&gt;",

                '"': "&quot;",

                "'": "&#039;"

            };

            return entities[character];

        }
    );

}


/* =====================================
   TOAST MESSAGE
===================================== */

function showToast(message) {

    elements.toast.textContent =
        message;

    elements.toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {

        elements.toast.classList.remove("show");

    }, 3000);

}
