"use strict";

const JSON_FILE = "./lectures.json";

let subjectsData = [];

const subjectsContainer =
    document.getElementById("subjectsContainer");

const searchInput =
    document.getElementById("searchInput");

const viewer =
    document.getElementById("viewer");

const pdfFrame =
    document.getElementById("pdfFrame");


// ===================================
// LOAD JSON
// ===================================

async function loadLectures() {

    subjectsContainer.innerHTML =
        '<div class="loading">جاري تحميل المكتبة...</div>';

    setStatus("جاري الاتصال", false);

    try {

        const response = await fetch(
            JSON_FILE + "?t=" + Date.now()
        );

        if (!response.ok) {

            throw new Error(
                "تعذر تحميل lectures.json"
            );

        }

        const data = await response.json();

        if (!data.subjects ||
            !Array.isArray(data.subjects)) {

            throw new Error(
                "تنسيق ملف JSON غير صحيح"
            );

        }

        subjectsData = data.subjects;

        renderSubjects(subjectsData);

        updateStatistics();

        setStatus("متصل", true);

    } catch (error) {

        console.error(error);

        subjectsContainer.innerHTML = `
            <div class="error">
                ⚠️ تعذر تحميل المكتبة.
                <br>
                تأكد من وجود ملف lectures.json
                في المجلد الرئيسي.
                <br>
                <button class="secondary-btn"
                        onclick="loadLectures()">
                    إعادة المحاولة
                </button>
            </div>
        `;

        setStatus("تعذر الاتصال", false);

    }

}


// ===================================
// STATUS
// ===================================

function setStatus(message, connected) {

    const status =
        document.getElementById("connectionStatus");

    status.textContent = message;

    const dot =
        document.querySelector(".status-dot");

    dot.style.background =
        connected ? "#35e6aa" : "#ff5252";

    dot.style.boxShadow =
        connected
            ? "0 0 15px #35e6aa"
            : "0 0 15px #ff5252";

}


// ===================================
// STATISTICS
// ===================================

function updateStatistics() {

    const totalSubjects =
        subjectsData.length;

    const totalLectures =
        subjectsData.reduce(
            (total, subject) => {

                return total +
                    (Array.isArray(subject.files)
                        ? subject.files.length
                        : 0);

            },
            0
        );

    document.getElementById(
        "subjectCount"
    ).textContent = totalSubjects;

    document.getElementById(
        "lectureCount"
    ).textContent = totalLectures;

}


// ===================================
// SAFE URL
// ===================================

function getFileURL(path) {

    if (typeof path !== "string" || !path.trim()) {

        throw new Error("مسار الملف فارغ");

    }

    const cleanPath = path.trim();

    if (
        cleanPath.startsWith("/") ||
        cleanPath.includes("\\") ||
        cleanPath.split("/").some(
            part => part === ".."
        )
    ) {

        throw new Error("مسار الملف غير صالح");

    }

    const encodedPath = cleanPath
        .split("/")
        .map(part => encodeURIComponent(part))
        .join("/");

    return new URL(
        encodedPath,
        document.baseURI
    ).href;

}


// ===================================
// RENDER SUBJECTS
// ===================================

function renderSubjects(subjects) {

    subjectsContainer.innerHTML = "";

    if (!subjects.length) {

        subjectsContainer.innerHTML =
            '<div class="empty">لا توجد مواد دراسية حالياً.</div>';

        return;

    }

    subjects.forEach((subject, index) => {

        const files = Array.isArray(subject.files)
            ? subject.files
            : [];

        const card = document.createElement("div");

        card.className = "subject-card";

        const header = document.createElement("div");

        header.className = "subject-header";

        const name = document.createElement("div");

        name.className = "subject-name";

        const icon = document.createElement("div");

        icon.className = "subject-icon";

        icon.textContent = "📁";

        const title = document.createElement("span");

        title.textContent = subject.name ||
                            subject.id ||
                            "مادة دراسية";

        name.appendChild(icon);

        name.appendChild(title);

        const count = document.createElement("span");

        count.className = "subject-count";

        count.textContent =
            files.length + " محاضرة";

        header.appendChild(name);

        header.appendChild(count);

        const filesContainer =
            document.createElement("div");

        filesContainer.className = "subject-files";

        files.forEach(file => {

            filesContainer.appendChild(
                createLectureItem(file)
            );

        });

        header.addEventListener("click", () => {

            card.classList.toggle("open");

        });

        card.appendChild(header);

        card.appendChild(filesContainer);

        subjectsContainer.appendChild(card);

    });

}


// ===================================
// CREATE LECTURE
// ===================================

function createLectureItem(file) {

    const item = document.createElement("div");

    item.className = "lecture-item";

    const info = document.createElement("div");

    info.className = "lecture-info";

    const icon = document.createElement("div");

    icon.className = "lecture-icon";

    icon.textContent = "📄";

    const details = document.createElement("div");

    const title = document.createElement("h4");

    title.textContent = file.name || "محاضرة بدون اسم";

    const size = document.createElement("small");

    size.textContent = formatSize(file.size || 0);

    details.appendChild(title);

    details.appendChild(size);

    info.appendChild(icon);

    info.appendChild(details);

    const actions = document.createElement("div");

    actions.className = "lecture-actions";

    const preview = document.createElement("button");

    preview.className = "action-btn preview-btn";

    preview.textContent = "👁 معاينة";

    preview.addEventListener("click", () => {

        openViewer(file);

    });

    const download = document.createElement("a");

    download.className = "action-btn";

    download.textContent = "⬇ تحميل";

    download.addEventListener("click", event => {

        try {

            download.href = getFileURL(file.path);

            download.download = file.name || "lecture.pdf";

        } catch (error) {

            event.preventDefault();

            alert(error.message);

        }

    });

    actions.appendChild(preview);

    actions.appendChild(download);

    item.appendChild(info);

    item.appendChild(actions);

    return item;

}


// ===================================
// PDF VIEWER
// ===================================

function openViewer(file) {

    try {

        const fileURL = getFileURL(file.path);

        if (!file.path.toLowerCase().endsWith(".pdf")) {

            alert("هذا الملف ليس PDF");

            return;

        }

        document.getElementById(
            "viewerTitle"
        ).textContent = file.name;

        document.getElementById(
            "downloadButton"
        ).href = fileURL;

        document.getElementById(
            "downloadButton"
        ).download = file.name;

        document.getElementById(
            "openButton"
        ).href = fileURL;

        pdfFrame.src =
            fileURL + "#toolbar=1&navpanes=0&view=FitH";

        viewer.classList.add("active");

        document.body.style.overflow = "hidden";

    } catch (error) {

        console.error(error);

        alert("تعذر فتح الملف: " + error.message);

    }

}


// ===================================
// CLOSE VIEWER
// ===================================

function closeViewer() {

    viewer.classList.remove("active");

    pdfFrame.src = "about:blank";

    document.body.style.overflow = "";

}


// ===================================
// CLOSE ON BACKGROUND
// ===================================

viewer.addEventListener("click", event => {

    if (event.target === viewer) {

        closeViewer();

    }

});


// ===================================
// SEARCH
// ===================================

searchInput.addEventListener("input", () => {

    const query =
        searchInput.value.trim().toLowerCase();

    if (!query) {

        renderSubjects(subjectsData);

        return;

    }

    const filtered = subjectsData
        .map(subject => {

            const matchingFiles =
                (subject.files || []).filter(file => {

                    return (
                        (file.name || "")
                            .toLowerCase()
                            .includes(query)
                    );

                });

            const subjectMatches =
                (subject.name || subject.id || "")
                    .toLowerCase()
                    .includes(query);

            return {

                ...subject,

                files: subjectMatches
                    ? subject.files
                    : matchingFiles

            };

        })
        .filter(subject => subject.files.length > 0);

    renderSubjects(filtered);

});


// ===================================
// FILE SIZE
// ===================================

function formatSize(bytes) {

    if (!bytes) {

        return "ملف PDF";

    }

    const mb = bytes / (1024 * 1024);

    if (mb < 1) {

        return (bytes / 1024).toFixed(1) + " KB";

    }

    return mb.toFixed(2) + " MB";

}


// ===================================
// SCROLL
// ===================================

function scrollToLectures() {

    document.getElementById(
        "library"
    ).scrollIntoView({

        behavior: "smooth"

    });

}


// ===================================
// KEYBOARD
// ===================================

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        closeViewer();

    }

});


// ===================================
// START
// ===================================

loadLectures();
