"use strict";

/* =====================================
   GITHUB CONFIGURATION
===================================== */

const CONFIG = {
    OWNER: "opithn-glitch",
    REPO: "Lectures",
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

const subjectErrors = new Map();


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

    let response;

    try {

        response = await fetch(url, {

            method: "GET",

            cache: "no-store",

            headers: {
                "Accept": "application/vnd.github+json"
            }

        });

    } catch (error) {

        throw new Error(
            "فشل الاتصال بالإنترنت أو بخوادم GitHub."
        );

    }

    let data;

    try {

        data = await response.json();

    } catch (error) {

        throw new Error(
            "تعذر قراءة استجابة GitHub."
        );

    }


    /* Folder not found */

    if (response.status === 404) {

        console.warn(
            "GitHub folder not found:",
            path
        );

        return [];

    }


    /* API rate limit */

    if (response.status === 403) {

        throw new Error(
            "تم تجاوز الحد المسموح لطلبات GitHub API: " +
            (data.message || "")
        );

    }


    /* Repository access error */

    if (response.status === 401) {

        throw new Error(
            "لا توجد صلاحية للوصول إلى المستودع."
        );

    }


    /* Other errors */

    if (!response.ok) {

        throw new Error(
            `GitHub API Error ${response.status}: ` +
            (data.message || "Unknown error")
        );

    }


    if (!Array.isArray(data)) {

        return [];

    }


    /* Extract PDF files */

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

        .sort((a, b) => {

            return a.name.localeCompare(
                b.name,
                "ar",
                { numeric: true }
            );

        });

}


/* =====================================
   LOAD ALL SUBJECTS
===================================== */

async function loadAllSubjects() {

    setConnectionStatus("جاري الاتصال...");

    let totalFiles = 0;

    let successfulRequests = 0;

    subjectErrors.clear();


    const results = await Promise.all(

        SUBJECTS.map(async subject => {

            try {

                const files =
                    await getGitHubFiles(subject.folder);

                subjectCache.set(
                    subject.folder,
                    files
                );

                successfulRequests++;

                totalFiles += files.length;

                return {
                    success: true,
                    subject: subject.name,
                    files: files.length
                };

            } catch (error) {

                console.error(
                    "Subject loading error:",
                    subject.name,
                    error
                );

                subjectCache.set(
                    subject.folder,
                    []
                );

                subjectErrors.set(
                    subject.folder,
                    error.message
                );

                return {
                    success: false,
                    subject: subject.name,
                    error: error.message
                };

            }

        })

    );


    /* Update total files */

    elements.filesCount.textContent =
        totalFiles;


    /* Render subjects */

    renderSubjects(SUBJECTS);


    /* Connection status */

    if (successfulRequests === SUBJECTS.length) {

        setConnectionStatus("المكتبة متصلة");

    } else if (successfulRequests > 0) {

        setConnectionStatus("اتصال جزئي");

        console.warn(
            "Some subjects failed:",
            results.filter(item => !item.success)
        );

    } else {

        setConnectionStatus("تعذر الاتصال");

        showToast(
            "تعذر الاتصال بـ GitHub. تحقق من المستودع."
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

        subjectErrors.delete(subject.folder);


        renderLectures(files);

        renderSubjects(SUBJECTS);

        updateTotalFiles();


    } catch (error) {

        console.error(error);


        elements.lecturesList.innerHTML = `

            <div class="empty-state">

                <i class="fa-solid fa-triangle-exclamation"></i>

                <h3>تعذر تحميل ملفات هذه المادة</h3>

                <p>${escapeHTML(error.message)}</p>

                <button
                    class="action-button"
                    onclick="refreshLibrary()">

                    إعادة المحاولة

                </button>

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

        const error =
            currentSubject
                ? subjectErrors.get(currentSubject.folder)
                : null;


        elements.lecturesList.innerHTML = `

            <div class="empty-state">

                <i class="fa-solid fa-folder-open"></i>

                <h3>
                    ${error ? "تعذر تحميل المحاضرات" : "لا توجد محاضرات حالياً"}
                </h3>

                <p>
                    ${error
                        ? escapeHTML(error)
                        : "سيتم عرض الملفات تلقائياً عند إضافتها إلى GitHub."
                    }
                </p>

            </div>

        `;

        return;

    }


    files.forEach(file => {

        const item =
            document.createElement("div");

        item.className = "lecture-item";


        /* File information */

        const info =
            document.createElement("div");

        info.className = "lecture-info";


        /* PDF icon */

        const icon =
            document.createElement("div");

        icon.className = "pdf-icon";

        icon.innerHTML = `

            <i class="fa-solid fa-file-pdf"></i>

        `;


        /* Text */

        const textContainer =
            document.createElement("div");


        const title =
            document.createElement("h3");


        /* Original filename */

        title.textContent =
            file.name;


        const size =
            document.createElement("p");

        size.textContent =
            formatFileSize(file.size);


        textContainer.appendChild(title);

        textContainer.appendChild(size);


        info.appendChild(icon);

        info.appendChild(textContainer);


        /* Actions */

        const actions =
            document.createElement("div");

        actions.className = "lecture-actions";


        /* Preview button */

        const previewButton =
            document.createElement("button");

        previewButton.className =
            "action-button";

        previewButton.innerHTML = `

            <i class="fa-solid fa-eye"></i>

            معاينة

        `;


        previewButton.addEventListener("click", () => {

            previewLecture(file);

        });


        /* Download button */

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


    /* Display PDF */

    elements.pdfFrame.src =
        file.downloadUrl;


    /* Download link */

    elements.previewDownload.href =
        file.downloadUrl;

    elements.previewDownload.download =
        file.name;

    elements.previewDownload.target =
        "_blank";


    elements.previewDownload.setAttribute(
        "aria-label",
        `تحميل ${file.name}`
    );


    /* Open modal */

    elements.previewModal.classList.remove("hidden");

    document.body.style.overflow = "hidden";

}


/* =====================================
   CLOSE PREVIEW
===================================== */

function closePreview() {

    elements.previewModal.classList.add("hidden");

    elements.pdfFrame.src =
        "about:blank";

    document.body.style.overflow = "";

}


/* Close by clicking outside */

elements.previewModal.addEventListener(
    "click",
    event => {

        if (event.target === elements.previewModal) {

            closePreview();

        }

    }
);


/* Close with Escape */

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        closePreview();

    }

});


/* =====================================
   DOWNLOAD PDF
===================================== */

async function downloadLecture(file) {

    const downloadUrl =
        file.downloadUrl;


    if (!downloadUrl) {

        showToast("رابط التحميل غير متوفر.");

        return;

    }


    showToast("جاري تجهيز الملف...");


    try {

        const response =
            await fetch(downloadUrl);


        if (!response.ok) {

            throw new Error(
                `Download failed: ${response.status}`
            );

        }


        const blob =
            await response.blob();


        const objectUrl =
            URL.createObjectURL(blob);


        const link =
            document.createElement("a");


        link.href =
            objectUrl;


        /* Preserve original filename */

        link.download =
            file.name;


        document.body.appendChild(link);


        link.click();


        link.remove();


        setTimeout(() => {

            URL.revokeObjectURL(objectUrl);

        }, 30000);


        showToast(
            "بدأ تحميل المحاضرة بنجاح."
        );


    } catch (error) {

        console.error(
            "Download error:",
            error
        );


        /* Fallback */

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

    subjectErrors.clear();


    await loadAllSubjects();


    if (currentSubject) {

        const subject = currentSubject;

        await openSubject(subject);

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


    while (
        size >= 1024 &&
        index < units.length - 1
    ) {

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


/* =====================================
   GLOBAL FUNCTIONS
===================================== */

window.openSubject = openSubject;

window.backToSubjects = backToSubjects;

window.refreshLibrary = refreshLibrary;

window.closePreview = closePreview;

window.previewLecture = previewLecture;

window.downloadLecture = downloadLecture;
