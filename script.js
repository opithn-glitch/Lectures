(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const els = {
    subjects: $("subjects"), search: $("searchInput"), subjectCount: $("subjectCount"),
    lectureCount: $("lectureCount"), total: $("totalLabel"), error: $("errorState"),
    errorMessage: $("errorMessage"), empty: $("emptyState"), viewer: $("viewer"),
    frame: $("pdfFrame"), viewerName: $("viewerName"), viewerSubject: $("viewerSubject"),
    download: $("downloadBtn"), newTab: $("newTabBtn"), fallbackOpen: $("fallbackOpen"),
    fallback: $("pdfFallback"), connection: $("connectionText")
  };

  let library = [];

  // Encode each path segment separately so Arabic names and spaces work without
  // changing folder separators.
  function resolveFilePath(rawPath) {
    if (typeof rawPath !== "string" || !rawPath.trim()) {
      throw new Error("مسار الملف فارغ في lectures.json");
    }
    const clean = rawPath.trim().replace(/\\/g, "/").replace(/^\.\//, "");
    if (clean.startsWith("/") || /^[a-z]+:/i.test(clean) || clean.split("/").includes("..")) {
      throw new Error("اكتب مساراً نسبياً من مجلد المشروع، مثل: lectures/drawing/محاضرة1.pdf");
    }
    if (!/\.pdf$/i.test(clean)) throw new Error("الملف المحدد ليس بصيغة PDF: " + clean);
    const encoded = clean.split("/").map(part => encodeURIComponent(part)).join("/");
    return new URL(encoded, document.baseURI).href;
  }

  function normalizeLibrary(data) {
    if (!data || !Array.isArray(data.subjects)) {
      throw new Error("تنسيق lectures.json غير صحيح: يجب أن يحتوي على subjects.");
    }
    return data.subjects.map((subject, index) => {
      if (!subject || typeof subject.name !== "string" || !Array.isArray(subject.files)) {
        throw new Error("بيانات المادة رقم " + (index + 1) + " غير مكتملة.");
      }
      return {
        id: String(subject.id || index + 1),
        name: subject.name,
        files: subject.files.map(file => {
          if (!file || typeof file.name !== "string" || typeof file.path !== "string") {
            throw new Error("تأكد من وجود name و path لكل محاضرة في JSON.");
          }
          return { name: file.name, path: file.path };
        })
      };
    });
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function openViewer(file, subjectName) {
    let url;
    try { url = resolveFilePath(file.path); }
    catch (error) { alert(error.message); return; }

    els.viewerName.textContent = file.name;
    els.viewerSubject.textContent = subjectName;
    els.download.href = url;
    els.download.setAttribute("download", file.name.toLowerCase().endsWith(".pdf") ? file.name : file.name + ".pdf");
    els.newTab.href = url;
    els.fallbackOpen.href = url;
    els.fallback.classList.add("hidden");
    els.frame.classList.remove("hidden");
    // Native browser PDF viewer. The open/download buttons remain available
    // when a mobile browser does not support embedding PDFs.
    els.frame.src = url + "#toolbar=1&navpanes=0&view=FitH";
    els.viewer.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeViewer() {
    els.viewer.classList.add("hidden");
    els.frame.src = "about:blank";
    document.body.style.overflow = "";
  }

  function render() {
    const query = els.search.value.trim().toLocaleLowerCase();
    els.subjects.replaceChildren();
    let visibleSubjects = 0;
    let visibleFiles = 0;

    library.forEach(subject => {
      const matchedFiles = subject.files.filter(file =>
        (subject.name + " " + file.name).toLocaleLowerCase().includes(query)
      );
      if (query && !subject.name.toLocaleLowerCase().includes(query) && matchedFiles.length === 0) return;
      const filesToShow = query && subject.name.toLocaleLowerCase().includes(query) ? subject.files : matchedFiles;
      if (!filesToShow.length) return;

      visibleSubjects++;
      visibleFiles += filesToShow.length;
      const card = make("article", "subject-card");
      const head = make("button", "subject-head");
      head.type = "button";
      const title = make("span", "", "▰  " + subject.name);
      const count = make("span", "", filesToShow.length + " محاضرة");
      head.append(title, count);
      const content = make("div", "subject-content");

      filesToShow.forEach(file => {
        const row = make("div", "lecture-row");
        const info = make("div", "lecture-info");
        info.append(make("span", "mini-pdf", "PDF"), make("span", "lecture-name", file.name));
        const actions = make("div", "lecture-actions");
        const preview = make("button", "small-btn preview", "معاينة");
        preview.type = "button";
        preview.addEventListener("click", () => openViewer(file, subject.name));
        const download = make("a", "small-btn", "تحميل");
        try {
          download.href = resolveFilePath(file.path);
          download.download = file.name;
        } catch (error) {
          download.href = "#";
          download.title = error.message;
          download.addEventListener("click", event => { event.preventDefault(); alert(error.message); });
        }
        actions.append(preview, download);
        row.append(info, actions);
        content.append(row);
      });

      head.addEventListener("click", () => content.classList.toggle("hidden"));
      card.append(head, content);
      els.subjects.append(card);
    });

    els.empty.classList.toggle("hidden", visibleSubjects !== 0);
    els.total.textContent = visibleFiles + " محاضرة";
  }

  async function loadLibrary() {
    els.error.classList.add("hidden");
    els.empty.classList.add("hidden");
    els.subjects.replaceChildren(make("div", "loading", "جاري تحميل المحاضرات..."));
    try {
      const response = await fetch(new URL("./lectures.json", document.baseURI).href, { cache: "no-store" });
      if (!response.ok) throw new Error("تعذر قراءة lectures.json (HTTP " + response.status + ").");
      const data = await response.json();
      library = normalizeLibrary(data);
      const total = library.reduce((sum, subject) => sum + subject.files.length, 0);
      els.subjectCount.textContent = library.length;
      els.lectureCount.textContent = total;
      els.total.textContent = total + " محاضرة";
      els.connection.textContent = "المكتبة متصلة";
      render();
    } catch (error) {
      els.subjects.replaceChildren();
      els.errorMessage.textContent = error.message;
      els.error.classList.remove("hidden");
      els.connection.textContent = "تعذر الاتصال";
      els.subjectCount.textContent = "0";
      els.lectureCount.textContent = "0";
    }
  }

  els.search.addEventListener("input", render);
  $("refreshBtn").addEventListener("click", loadLibrary);
  $("retryBtn").addEventListener("click", loadLibrary);
  $("browseBtn").addEventListener("click", () => $("library").scrollIntoView({ behavior: "smooth" }));
  $("closeViewer").addEventListener("click", closeViewer);
  els.viewer.addEventListener("click", event => { if (event.target === els.viewer) closeViewer(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeViewer(); });

  // If the embedded viewer is blocked, show the explicit open/download fallback.
  els.frame.addEventListener("error", () => els.fallback.classList.remove("hidden"));
  loadLibrary();
})();
