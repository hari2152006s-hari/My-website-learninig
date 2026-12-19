(function () {
  "use strict";

  /* ========================================================================
     1. Demo Data (Clearly Editable Sample Content)
     ======================================================================== */
  // Minimal valid 1-page PDF for initial demo download (clearly labeled sample)
  const SAMPLE_PDF_TEXT = [
    "%PDF-1.4",
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    "4 0 obj << /Length 118 >> stream",
    "BT /F1 18 Tf 72 700 Td (Sample Resume - Editable Demo) Tj 0 -30 Td /F1 12 Tf (Replace this PDF via the Edit Profile dashboard.) Tj ET",
    "endstream endobj",
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    "xref",
    "0 6",
    "0000000000 65535 f ",
    "0000000009 00000 n ",
    "0000000058 00000 n ",
    "0000000115 00000 n ",
    "0000000241 00000 n ",
    "0000000409 00000 n ",
    "trailer << /Size 6 /Root 1 0 R >>",
    "startxref",
    "477",
    "%%EOF"
  ].join("\n");

  const SAMPLE_PDF_DATA_URL = "data:application/pdf;base64," + btoa(SAMPLE_PDF_TEXT);

  const DEMO_PROFILE = {
    version: 1,
    profile: {
      name: "Alex Rivera",
      headline: "Sample Profile — Computer Science Student & Web Builder",
      intro:
        "This is an editable personal website template. Click \"Edit Profile\" in the top right to customize your bio, projects, skills, and resume.",
      about:
        "Welcome to your personal digital profile. Everything on this page is stored separately from the layout and can be updated directly through the built-in dashboard.\n\nReplace this sample biography with your own story, focus areas, and interests. Empty sections are automatically hidden so your public page always stays clean.",
      photo: ""
    },
    education: [
      {
        id: "edu-1",
        degree: "B.S. in Computer Science (Sample Entry)",
        institution: "State University",
        period: "2023 – 2027",
        details: "Focus on human-computer interaction, web systems, and software design."
      }
    ],
    skills: [
      {
        id: "skill-1",
        category: "Frontend",
        items: ["HTML5", "CSS3", "JavaScript", "Responsive Design", "Accessibility"]
      },
      {
        id: "skill-2",
        category: "Tools & Workflow",
        items: ["Git", "VS Code", "Figma", "Browser DevTools"]
      }
    ],
    projects: [
      {
        id: "proj-1",
        title: "Editable Personal Website (Sample)",
        description:
          "A self-contained personal portfolio with a built-in editing dashboard and browser persistence.",
        technologies: ["HTML5", "CSS3", "Vanilla JS", "localStorage"],
        image: "",
        githubUrl: "https://github.com/example/personal-portfolio",
        liveUrl: "https://example.com",
        status: "Completed"
      },
      {
        id: "proj-2",
        title: "Study Notes Organizer (Sample)",
        description:
          "A lightweight markdown-inspired note organizer designed for fast keyboard navigation.",
        technologies: ["JavaScript", "CSS Grid", "Web Storage"],
        image: "",
        githubUrl: "https://github.com/example/study-notes",
        liveUrl: "",
        status: "In Progress"
      }
    ],
    achievements: [
      {
        id: "ach-1",
        title: "Sample Academic Award",
        description: "Placeholder entry — replace with your own honors, scholarships, or milestones.",
        date: "2025 – 2026"
      }
    ],
    resume: {
      fileName: "Sample-Resume-Editable.pdf",
      fileSize: SAMPLE_PDF_TEXT.length,
      mimeType: "application/pdf",
      dataUrl: SAMPLE_PDF_DATA_URL,
      updatedAt: "Demo data"
    },
    contact: {
      email: "alex.sample@example.com",
      github: "https://github.com/example",
      linkedin: "https://linkedin.com/in/example",
      otherLinks: [
        {
          id: "link-1",
          label: "Website",
          url: "https://example.com"
        }
      ]
    }
  };

  /* ========================================================================
     2. Storage Abstraction (Future-Compatible with Backend APIs)
     ======================================================================== */
  const STORAGE_KEY = "personal_portfolio_profile_v1";
  const MAX_RESUME_BYTES = 1.5 * 1024 * 1024; // 1.5 MB safe limit for localStorage

  function cloneData(obj) {
    if (typeof structuredClone === "function") {
      return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
  }

  function createId(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  }

  /**
   * StorageAdapter defines the persistence contract.
   * A future version can replace LocalStorageAdapter with an ApiStorageAdapter
   * without changing the UI or rendering layers.
   */
  const LocalStorageAdapter = {
    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || !parsed.profile) {
          return null;
        }
        return parsed;
      } catch (err) {
        console.warn("Failed to read profile from localStorage:", err);
        return null;
      }
    },

    save(data) {
      const serialized = JSON.stringify(data);
      localStorage.setItem(STORAGE_KEY, serialized);
      return true;
    },

    clear() {
      localStorage.removeItem(STORAGE_KEY);
    },

    getUsageBytes() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? new Blob([raw]).size : 0;
      } catch {
        return 0;
      }
    }
  };

  const ProfileStore = {
    adapter: LocalStorageAdapter,

    init() {
      const stored = this.adapter.load();
      if (stored) {
        return this.normalize(stored);
      }
      const initial = cloneData(DEMO_PROFILE);
      try {
        this.adapter.save(initial);
      } catch {
        // Ignore if storage is disabled
      }
      return initial;
    },

    save(profileData) {
      const normalized = this.normalize(profileData);
      this.adapter.save(normalized);
      return normalized;
    },

    resetToDemo() {
      const fresh = cloneData(DEMO_PROFILE);
      this.adapter.save(fresh);
      return fresh;
    },

    normalize(data) {
      const base = cloneData(DEMO_PROFILE);
      return {
        version: 1,
        profile: {
          name: String(data?.profile?.name ?? "").trim(),
          headline: String(data?.profile?.headline ?? "").trim(),
          intro: String(data?.profile?.intro ?? "").trim(),
          about: String(data?.profile?.about ?? "").trim(),
          photo: typeof data?.profile?.photo === "string" ? data.profile.photo : ""
        },
        education: Array.isArray(data?.education)
          ? data.education.map((item) => ({
              id: item.id || createId("edu"),
              degree: String(item.degree ?? "").trim(),
              institution: String(item.institution ?? "").trim(),
              period: String(item.period ?? "").trim(),
              details: String(item.details ?? "").trim()
            }))
          : base.education,
        skills: Array.isArray(data?.skills)
          ? data.skills.map((group) => ({
              id: group.id || createId("skill"),
              category: String(group.category ?? "").trim(),
              items: Array.isArray(group.items)
                ? group.items.map((s) => String(s).trim()).filter(Boolean)
                : []
            }))
          : base.skills,
        projects: Array.isArray(data?.projects)
          ? data.projects.map((proj) => ({
              id: proj.id || createId("proj"),
              title: String(proj.title ?? "").trim(),
              description: String(proj.description ?? "").trim(),
              technologies: Array.isArray(proj.technologies)
                ? proj.technologies.map((t) => String(t).trim()).filter(Boolean)
                : [],
              image: typeof proj.image === "string" ? proj.image : "",
              githubUrl: String(proj.githubUrl ?? "").trim(),
              liveUrl: String(proj.liveUrl ?? "").trim(),
              status: String(proj.status ?? "Completed").trim() || "Completed"
            }))
          : base.projects,
        achievements: Array.isArray(data?.achievements)
          ? data.achievements.map((ach) => ({
              id: ach.id || createId("ach"),
              title: String(ach.title ?? "").trim(),
              description: String(ach.description ?? "").trim(),
              date: String(ach.date ?? "").trim()
            }))
          : base.achievements,
        resume:
          data?.resume && typeof data.resume === "object" && data.resume.dataUrl
            ? {
                fileName: String(data.resume.fileName || "Resume.pdf"),
                fileSize: Number(data.resume.fileSize || 0),
                mimeType: "application/pdf",
                dataUrl: String(data.resume.dataUrl),
                updatedAt: String(data.resume.updatedAt || "")
              }
            : null,
        contact: {
          email: String(data?.contact?.email ?? "").trim(),
          github: String(data?.contact?.github ?? "").trim(),
          linkedin: String(data?.contact?.linkedin ?? "").trim(),
          otherLinks: Array.isArray(data?.contact?.otherLinks)
            ? data.contact.otherLinks.map((lnk) => ({
                id: lnk.id || createId("link"),
                label: String(lnk.label ?? "").trim(),
                url: String(lnk.url ?? "").trim()
              }))
            : []
        }
      };
    }
  };

  /* ========================================================================
     3. Security, Formatting & File Helpers
     ======================================================================== */
  function sanitizeUrl(rawUrl, options = {}) {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";

    if (options.allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
      return trimmed;
    }
    if (options.allowDataPdf && /^data:application\/pdf;base64,/i.test(trimmed)) {
      return trimmed;
    }

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.href;
      }
      if (options.allowMailto && parsed.protocol === "mailto:") {
        return parsed.href;
      }
    } catch {
      return "";
    }
    return "";
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function getInitials(name) {
    const parts = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatBytes(bytes) {
    if (!bytes || bytes < 1024) return (bytes || 0) + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function compressImageFile(file, maxDim = 700, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith("image/")) {
        reject(new Error("Please select a valid image file."));
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          URL.revokeObjectURL(objectUrl);
          resolve(dataUrl);
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Could not load the selected image."));
      };
      img.src = objectUrl;
    });
  }

  function readPdfFile(file) {
    return new Promise((resolve, reject) => {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        reject(new Error("Please select a PDF file (.pdf)."));
        return;
      }
      if (file.size > MAX_RESUME_BYTES) {
        reject(
          new Error(
            `File is too large (${formatBytes(file.size)}). Browser localStorage demo supports PDFs up to ${formatBytes(MAX_RESUME_BYTES)}.`
          )
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          fileName: file.name,
          fileSize: file.size,
          mimeType: "application/pdf",
          dataUrl: String(reader.result),
          updatedAt: new Date().toLocaleDateString()
        });
      };
      reader.onerror = () => reject(new Error("Failed to read the PDF file."));
      reader.readAsDataURL(file);
    });
  }

  function triggerResumeDownload(resumeObj) {
    if (!resumeObj || !resumeObj.dataUrl) {
      showToast("No resume file is currently stored.", true);
      return;
    }
    const safeDataUrl = sanitizeUrl(resumeObj.dataUrl, { allowDataPdf: true });
    if (!safeDataUrl) {
      showToast("Stored resume format is invalid.", true);
      return;
    }
    const link = document.createElement("a");
    link.href = safeDataUrl;
    link.download = resumeObj.fileName || "Resume.pdf";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  /* ========================================================================
     4. Application State & DOM References
     ======================================================================== */
  let savedProfile = ProfileStore.init();
  let draftProfile = cloneData(savedProfile);
  let activeMode = "public"; // "public" | "editor" | "preview"
  let isDirty = false;
  let toastTimer = null;

  const els = {
    previewBanner: document.getElementById("preview-banner"),
    previewBackBtn: document.getElementById("preview-back-btn"),
    previewSaveBtn: document.getElementById("preview-save-btn"),
    siteHeader: document.getElementById("site-header"),
    navBrand: document.getElementById("nav-brand"),
    mobileMenuToggle: document.getElementById("mobile-menu-toggle"),
    primaryNav: document.getElementById("primary-nav"),
    navList: document.getElementById("nav-list"),
    openEditorBtn: document.getElementById("open-editor-btn"),
    mainContent: document.getElementById("main-content"),
    siteFooter: document.getElementById("site-footer"),

    // Public profile elements
    heroName: document.getElementById("hero-name"),
    heroHeadline: document.getElementById("hero-headline"),
    heroIntro: document.getElementById("hero-intro"),
    heroPhoto: document.getElementById("hero-photo"),
    heroAvatarFallback: document.getElementById("hero-avatar-fallback"),
    heroProjectsBtn: document.getElementById("hero-projects-btn"),
    heroResumeBtn: document.getElementById("hero-resume-btn"),
    heroContactBtn: document.getElementById("hero-contact-btn"),
    aboutSection: document.getElementById("about"),
    aboutBody: document.getElementById("about-body"),
    educationSection: document.getElementById("education"),
    educationList: document.getElementById("education-list"),
    skillsSection: document.getElementById("skills"),
    skillsGrid: document.getElementById("skills-grid"),
    projectsSection: document.getElementById("projects"),
    projectsGrid: document.getElementById("projects-grid"),
    achievementsSection: document.getElementById("achievements"),
    achievementsList: document.getElementById("achievements-list"),
    contactSection: document.getElementById("contact"),
    resumeCard: document.getElementById("resume-card"),
    resumeMeta: document.getElementById("resume-meta"),
    publicResumeDownloadBtn: document.getElementById("public-resume-download-btn"),
    contactCard: document.getElementById("contact-card"),
    contactLinksList: document.getElementById("contact-links-list"),
    footerCopy: document.getElementById("footer-copy"),

    // Editor view elements
    editorView: document.getElementById("editor-view"),
    editorBackBtn: document.getElementById("editor-back-btn"),
    editorDirtyBadge: document.getElementById("editor-dirty-badge"),
    editorResetBtn: document.getElementById("editor-reset-btn"),
    editorCancelBtn: document.getElementById("editor-cancel-btn"),
    editorPreviewBtn: document.getElementById("editor-preview-btn"),
    editorSaveBtn: document.getElementById("editor-save-btn"),
    storageUsageText: document.getElementById("storage-usage-text"),

    // Editor profile inputs
    editorPhotoPreview: document.getElementById("editor-photo-preview"),
    editorPhotoFallback: document.getElementById("editor-photo-fallback"),
    inputPhotoFile: document.getElementById("input-photo-file"),
    removePhotoBtn: document.getElementById("remove-photo-btn"),
    inputName: document.getElementById("input-name"),
    inputHeadline: document.getElementById("input-headline"),
    inputIntro: document.getElementById("input-intro"),
    inputAbout: document.getElementById("input-about"),

    // Editor repeaters
    addEducationBtn: document.getElementById("add-education-btn"),
    editorEducationList: document.getElementById("editor-education-list"),
    addSkillGroupBtn: document.getElementById("add-skill-group-btn"),
    editorSkillsList: document.getElementById("editor-skills-list"),
    addProjectBtn: document.getElementById("add-project-btn"),
    editorProjectsList: document.getElementById("editor-projects-list"),
    addAchievementBtn: document.getElementById("add-achievement-btn"),
    editorAchievementsList: document.getElementById("editor-achievements-list"),

    // Editor resume & contact
    editorResumeStatus: document.getElementById("editor-resume-status"),
    inputResumeFile: document.getElementById("input-resume-file"),
    editorResumeDownloadBtn: document.getElementById("editor-resume-download-btn"),
    removeResumeBtn: document.getElementById("remove-resume-btn"),
    inputEmail: document.getElementById("input-email"),
    inputGithub: document.getElementById("input-github"),
    inputLinkedin: document.getElementById("input-linkedin"),
    addSocialLinkBtn: document.getElementById("add-social-link-btn"),
    editorSocialLinksList: document.getElementById("editor-social-links-list"),

    // Modal & Toast
    confirmModal: document.getElementById("confirm-modal"),
    confirmModalTitle: document.getElementById("confirm-modal-title"),
    confirmModalMessage: document.getElementById("confirm-modal-message"),
    confirmModalCancel: document.getElementById("confirm-modal-cancel"),
    confirmModalOk: document.getElementById("confirm-modal-ok"),
    toast: document.getElementById("toast")
  };

  /* ========================================================================
     5. UI Feedback (Toast & Confirmation Modal)
     ======================================================================== */
  function showToast(message, isError = false) {
    els.toast.textContent = message;
    els.toast.classList.toggle("is-error", Boolean(isError));
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 3400);
  }

  function showConfirmModal({ title, message, confirmLabel = "Confirm", isDanger = true }) {
    return new Promise((resolve) => {
      els.confirmModalTitle.textContent = title;
      els.confirmModalMessage.textContent = message;
      els.confirmModalOk.textContent = confirmLabel;
      els.confirmModalOk.className = isDanger ? "btn btn-danger btn-sm" : "btn btn-primary btn-sm";
      els.confirmModal.hidden = false;
      els.confirmModalOk.focus();

      function cleanup(result) {
        els.confirmModal.hidden = true;
        els.confirmModalOk.removeEventListener("click", onOk);
        els.confirmModalCancel.removeEventListener("click", onCancel);
        els.confirmModal.removeEventListener("click", onBackdrop);
        document.removeEventListener("keydown", onKey);
        resolve(result);
      }

      function onOk() {
        cleanup(true);
      }
      function onCancel() {
        cleanup(false);
      }
      function onBackdrop(e) {
        if (e.target === els.confirmModal) cleanup(false);
      }
      function onKey(e) {
        if (e.key === "Escape") cleanup(false);
      }

      els.confirmModalOk.addEventListener("click", onOk);
      els.confirmModalCancel.addEventListener("click", onCancel);
      els.confirmModal.addEventListener("click", onBackdrop);
      document.addEventListener("keydown", onKey);
    });
  }

  /* ========================================================================
     6. Public Profile Renderer (Safe DOM Construction, Empty Section Hiding)
     ======================================================================== */
  function toggleNavSectionLink(sectionId, visible) {
    const link = els.navList.querySelector(`[data-section="${sectionId}"]`);
    if (link && link.parentElement) {
      link.parentElement.hidden = !visible;
    }
  }

  function renderPublicProfile(data) {
    const { profile, education, skills, projects, achievements, resume, contact } = data;
    const displayName = profile.name || "Your Name";

    document.title = `${displayName} — Personal Portfolio`;
    els.navBrand.textContent = displayName;
    els.heroName.textContent = displayName;

    els.heroHeadline.textContent = profile.headline;
    els.heroHeadline.hidden = !profile.headline;

    els.heroIntro.textContent = profile.intro;
    els.heroIntro.hidden = !profile.intro;

    // Profile Photo
    const safePhoto = sanitizeUrl(profile.photo, { allowDataImage: true });
    if (safePhoto) {
      els.heroPhoto.src = safePhoto;
      els.heroPhoto.alt = `${displayName} profile photo`;
      els.heroPhoto.hidden = false;
      els.heroAvatarFallback.hidden = true;
    } else {
      els.heroPhoto.removeAttribute("src");
      els.heroPhoto.hidden = true;
      els.heroAvatarFallback.textContent = getInitials(displayName);
      els.heroAvatarFallback.hidden = false;
    }

    // Hero buttons
    const validProjects = projects.filter((p) => p.title || p.description);
    els.heroProjectsBtn.hidden = validProjects.length === 0;
    els.heroResumeBtn.hidden = !(resume && resume.dataUrl);

    // About Me
    els.aboutBody.innerHTML = "";
    if (profile.about) {
      const paragraphs = profile.about.split(/\n\s*\n/).filter((p) => p.trim());
      paragraphs.forEach((para) => {
        const p = document.createElement("p");
        p.textContent = para.trim();
        els.aboutBody.appendChild(p);
      });
      els.aboutSection.hidden = false;
      toggleNavSectionLink("about", true);
    } else {
      els.aboutSection.hidden = true;
      toggleNavSectionLink("about", false);
    }

    // Education
    els.educationList.innerHTML = "";
    const validEdu = education.filter((e) => e.degree || e.institution);
    if (validEdu.length > 0) {
      validEdu.forEach((edu) => {
        const card = document.createElement("article");
        card.className = "timeline-item";

        const top = document.createElement("div");
        top.className = "timeline-top";

        const deg = document.createElement("h3");
        deg.className = "timeline-degree";
        deg.textContent = edu.degree || "Program";
        top.appendChild(deg);

        if (edu.period) {
          const period = document.createElement("span");
          period.className = "timeline-period";
          period.textContent = edu.period;
          top.appendChild(period);
        }
        card.appendChild(top);

        if (edu.institution) {
          const inst = document.createElement("p");
          inst.className = "timeline-institution";
          inst.textContent = edu.institution;
          card.appendChild(inst);
        }

        if (edu.details) {
          const det = document.createElement("p");
          det.className = "timeline-details";
          det.textContent = edu.details;
          card.appendChild(det);
        }

        els.educationList.appendChild(card);
      });
      els.educationSection.hidden = false;
      toggleNavSectionLink("education", true);
    } else {
      els.educationSection.hidden = true;
      toggleNavSectionLink("education", false);
    }

    // Skills
    els.skillsGrid.innerHTML = "";
    const validSkillGroups = skills.filter((g) => g.category && g.items.length > 0);
    if (validSkillGroups.length > 0) {
      validSkillGroups.forEach((group) => {
        const card = document.createElement("div");
        card.className = "skill-group-card";

        const title = document.createElement("h3");
        title.className = "skill-group-title";
        title.textContent = group.category;
        card.appendChild(title);

        const tags = document.createElement("div");
        tags.className = "skill-tags";
        group.items.forEach((skillName) => {
          const tag = document.createElement("span");
          tag.className = "skill-tag";
          tag.textContent = skillName;
          tags.appendChild(tag);
        });
        card.appendChild(tags);
        els.skillsGrid.appendChild(card);
      });
      els.skillsSection.hidden = false;
      toggleNavSectionLink("skills", true);
    } else {
      els.skillsSection.hidden = true;
      toggleNavSectionLink("skills", false);
    }

    // Projects
    els.projectsGrid.innerHTML = "";
    if (validProjects.length > 0) {
      validProjects.forEach((proj) => {
        const card = document.createElement("article");
        card.className = "project-card";

        const media = document.createElement("div");
        media.className = "project-media";
        const safeProjImg = sanitizeUrl(proj.image, { allowDataImage: true });
        if (safeProjImg) {
          const img = document.createElement("img");
          img.src = safeProjImg;
          img.alt = proj.title ? `${proj.title} preview` : "Project preview";
          media.appendChild(img);
        } else {
          const placeholder = document.createElement("div");
          placeholder.className = "project-media-placeholder";
          placeholder.textContent = proj.title || "Project";
          media.appendChild(placeholder);
        }
        card.appendChild(media);

        const body = document.createElement("div");
        body.className = "project-body";

        const header = document.createElement("div");
        header.className = "project-header";

        const title = document.createElement("h3");
        title.className = "project-title";
        title.textContent = proj.title || "Untitled Project";
        header.appendChild(title);

        if (proj.status) {
          const badge = document.createElement("span");
          badge.className = "status-badge";
          badge.dataset.status = proj.status;
          badge.textContent = proj.status;
          header.appendChild(badge);
        }
        body.appendChild(header);

        if (proj.description) {
          const desc = document.createElement("p");
          desc.className = "project-description";
          desc.textContent = proj.description;
          body.appendChild(desc);
        }

        if (proj.technologies.length > 0) {
          const techRow = document.createElement("div");
          techRow.className = "project-tech";
          proj.technologies.forEach((tech) => {
            const pill = document.createElement("span");
            pill.className = "tech-pill";
            pill.textContent = tech;
            techRow.appendChild(pill);
          });
          body.appendChild(techRow);
        }

        const safeGitHub = sanitizeUrl(proj.githubUrl);
        const safeLive = sanitizeUrl(proj.liveUrl);
        if (safeGitHub || safeLive) {
          const linksRow = document.createElement("div");
          linksRow.className = "project-links";
          if (safeGitHub) {
            const a = document.createElement("a");
            a.className = "project-link";
            a.href = safeGitHub;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.textContent = "GitHub →";
            linksRow.appendChild(a);
          }
          if (safeLive) {
            const a = document.createElement("a");
            a.className = "project-link";
            a.href = safeLive;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.textContent = "Live Demo →";
            linksRow.appendChild(a);
          }
          body.appendChild(linksRow);
        }

        card.appendChild(body);
        els.projectsGrid.appendChild(card);
      });
      els.projectsSection.hidden = false;
      toggleNavSectionLink("projects", true);
    } else {
      els.projectsSection.hidden = true;
      toggleNavSectionLink("projects", false);
    }

    // Achievements
    els.achievementsList.innerHTML = "";
    const validAch = achievements.filter((a) => a.title || a.description);
    if (validAch.length > 0) {
      validAch.forEach((ach) => {
        const item = document.createElement("article");
        item.className = "achievement-item";

        const textWrap = document.createElement("div");
        const title = document.createElement("h3");
        title.className = "achievement-title";
        title.textContent = ach.title || "Achievement";
        textWrap.appendChild(title);

        if (ach.description) {
          const desc = document.createElement("p");
          desc.className = "achievement-desc";
          desc.textContent = ach.description;
          textWrap.appendChild(desc);
        }
        item.appendChild(textWrap);

        if (ach.date) {
          const date = document.createElement("span");
          date.className = "achievement-date";
          date.textContent = ach.date;
          item.appendChild(date);
        }

        els.achievementsList.appendChild(item);
      });
      els.achievementsSection.hidden = false;
      toggleNavSectionLink("achievements", true);
    } else {
      els.achievementsSection.hidden = true;
      toggleNavSectionLink("achievements", false);
    }

    // Resume Card
    if (resume && resume.dataUrl) {
      els.resumeCard.hidden = false;
      const sizeStr = resume.fileSize ? ` (${formatBytes(resume.fileSize)})` : "";
      const dateStr = resume.updatedAt ? ` · ${resume.updatedAt}` : "";
      els.resumeMeta.textContent = `${resume.fileName}${sizeStr}${dateStr}`;
    } else {
      els.resumeCard.hidden = true;
    }

    // Contact Links
    els.contactLinksList.innerHTML = "";
    const contactEntries = [];
    if (contact.email && isValidEmail(contact.email)) {
      contactEntries.push({
        label: "Email",
        text: contact.email,
        href: `mailto:${contact.email}`,
        external: false
      });
    }
    const safeGh = sanitizeUrl(contact.github);
    if (safeGh) {
      contactEntries.push({
        label: "GitHub",
        text: safeGh.replace(/^https?:\/\/(www\.)?/, ""),
        href: safeGh,
        external: true
      });
    }
    const safeLi = sanitizeUrl(contact.linkedin);
    if (safeLi) {
      contactEntries.push({
        label: "LinkedIn",
        text: safeLi.replace(/^https?:\/\/(www\.)?/, ""),
        href: safeLi,
        external: true
      });
    }
    (contact.otherLinks || []).forEach((lnk) => {
      const safeOther = sanitizeUrl(lnk.url);
      if (lnk.label && safeOther) {
        contactEntries.push({
          label: lnk.label,
          text: safeOther.replace(/^https?:\/\/(www\.)?/, ""),
          href: safeOther,
          external: true
        });
      }
    });

    if (contactEntries.length > 0) {
      contactEntries.forEach((entry) => {
        const li = document.createElement("li");
        li.className = "contact-link-item";

        const lbl = document.createElement("span");
        lbl.className = "contact-link-label";
        lbl.textContent = entry.label;
        li.appendChild(lbl);

        const a = document.createElement("a");
        a.className = "contact-link-value";
        a.href = entry.href;
        if (entry.external) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        a.textContent = entry.text;
        li.appendChild(a);

        els.contactLinksList.appendChild(li);
      });
      els.contactCard.hidden = false;
    } else {
      els.contactCard.hidden = true;
    }

    const showContactSection = !els.resumeCard.hidden || !els.contactCard.hidden;
    els.contactSection.hidden = !showContactSection;
    els.heroContactBtn.hidden = !showContactSection;
    toggleNavSectionLink("contact", showContactSection);

    // Footer
    els.footerCopy.textContent = `© ${new Date().getFullYear()} ${displayName}`;
  }

  /* ========================================================================
     7. View Switching (Public / Editor / Preview)
     ======================================================================== */
  function setMode(mode) {
    activeMode = mode;
    const isEditor = mode === "editor";
    const isPreview = mode === "preview";

    els.editorView.hidden = !isEditor;
    els.mainContent.hidden = isEditor;
    els.siteHeader.hidden = isEditor;
    els.siteFooter.hidden = isEditor;
    els.previewBanner.hidden = !isPreview;

    if (isEditor) {
      renderEditorAll();
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (isPreview) {
      renderPublicProfile(draftProfile);
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      renderPublicProfile(savedProfile);
    }
  }

  function markDirty(dirty = true) {
    isDirty = dirty;
    els.editorDirtyBadge.hidden = !isDirty;
  }

  function updateStorageIndicator() {
    const used = LocalStorageAdapter.getUsageBytes();
    els.storageUsageText.textContent = `${formatBytes(used)} used (~5 MB limit)`;
  }

  /* ========================================================================
     8. Editor Rendering & Form Binding
     ======================================================================== */
  function createRepeaterHeader(titleText, index, total, onMove, onDelete) {
    const header = document.createElement("div");
    header.className = "repeater-item-header";

    const title = document.createElement("h3");
    title.className = "repeater-item-title";
    title.textContent = titleText;
    header.appendChild(title);

    const actions = document.createElement("div");
    actions.className = "repeater-item-actions";

    if (index > 0) {
      const upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "btn btn-ghost btn-sm";
      upBtn.textContent = "↑";
      upBtn.title = "Move up";
      upBtn.addEventListener("click", () => onMove(index, -1));
      actions.appendChild(upBtn);
    }
    if (index < total - 1) {
      const downBtn = document.createElement("button");
      downBtn.type = "button";
      downBtn.className = "btn btn-ghost btn-sm";
      downBtn.textContent = "↓";
      downBtn.title = "Move down";
      downBtn.addEventListener("click", () => onMove(index, 1));
      actions.appendChild(downBtn);
    }

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-ghost-danger btn-sm";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => onDelete(index));
    actions.appendChild(delBtn);

    header.appendChild(actions);
    return header;
  }

  function createField({ label, type = "text", value = "", placeholder = "", rows = 3, onInput }) {
    const group = document.createElement("div");
    group.className = "form-group";

    const lbl = document.createElement("label");
    lbl.className = "form-label";
    lbl.textContent = label;
    group.appendChild(lbl);

    let control;
    if (type === "textarea") {
      control = document.createElement("textarea");
      control.className = "form-textarea";
      control.rows = rows;
    } else {
      control = document.createElement("input");
      control.className = "form-input";
      control.type = type;
    }
    control.value = value;
    control.placeholder = placeholder;
    control.addEventListener("input", (e) => {
      markDirty(true);
      onInput(e.target.value);
    });
    group.appendChild(control);
    return group;
  }

  function moveArrayItem(arr, index, delta) {
    const target = index + delta;
    if (target < 0 || target >= arr.length) return;
    const [item] = arr.splice(index, 1);
    arr.splice(target, 0, item);
  }

  function renderEditorProfile() {
    const { profile } = draftProfile;
    els.inputName.value = profile.name;
    els.inputHeadline.value = profile.headline;
    els.inputIntro.value = profile.intro;
    els.inputAbout.value = profile.about;

    const safePhoto = sanitizeUrl(profile.photo, { allowDataImage: true });
    if (safePhoto) {
      els.editorPhotoPreview.src = safePhoto;
      els.editorPhotoPreview.hidden = false;
      els.editorPhotoFallback.hidden = true;
      els.removePhotoBtn.hidden = false;
    } else {
      els.editorPhotoPreview.removeAttribute("src");
      els.editorPhotoPreview.hidden = true;
      els.editorPhotoFallback.textContent = getInitials(profile.name || "Your Name");
      els.editorPhotoFallback.hidden = false;
      els.removePhotoBtn.hidden = true;
    }
  }

  function renderEditorEducation() {
    els.editorEducationList.innerHTML = "";
    const list = draftProfile.education;
    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-editor-state";
      empty.textContent = "No education entries yet. Click \"+ Add Education\" to add one.";
      els.editorEducationList.appendChild(empty);
      return;
    }

    list.forEach((edu, idx) => {
      const card = document.createElement("div");
      card.className = "repeater-item";
      card.appendChild(
        createRepeaterHeader(
          edu.degree || `Education #${idx + 1}`,
          idx,
          list.length,
          (i, d) => {
            moveArrayItem(list, i, d);
            markDirty(true);
            renderEditorEducation();
          },
          (i) => {
            list.splice(i, 1);
            markDirty(true);
            renderEditorEducation();
          }
        )
      );

      const grid = document.createElement("div");
      grid.className = "form-grid";
      grid.appendChild(
        createField({
          label: "Degree / Program",
          value: edu.degree,
          placeholder: "e.g., B.S. in Computer Science",
          onInput: (val) => (edu.degree = val)
        })
      );
      grid.appendChild(
        createField({
          label: "Institution",
          value: edu.institution,
          placeholder: "e.g., State University",
          onInput: (val) => (edu.institution = val)
        })
      );
      grid.appendChild(
        createField({
          label: "Academic Period",
          value: edu.period,
          placeholder: "e.g., 2023 – 2027",
          onInput: (val) => (edu.period = val)
        })
      );
      card.appendChild(grid);

      card.appendChild(
        createField({
          label: "Relevant Information",
          type: "textarea",
          rows: 2,
          value: edu.details,
          placeholder: "Coursework, honors, thesis, or focus areas.",
          onInput: (val) => (edu.details = val)
        })
      );

      els.editorEducationList.appendChild(card);
    });
  }

  function renderEditorSkills() {
    els.editorSkillsList.innerHTML = "";
    const list = draftProfile.skills;
    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-editor-state";
      empty.textContent = "No skill categories yet. Click \"+ Add Category\" to add one.";
      els.editorSkillsList.appendChild(empty);
      return;
    }

    list.forEach((group, idx) => {
      const card = document.createElement("div");
      card.className = "repeater-item";
      card.appendChild(
        createRepeaterHeader(
          group.category || `Category #${idx + 1}`,
          idx,
          list.length,
          (i, d) => {
            moveArrayItem(list, i, d);
            markDirty(true);
            renderEditorSkills();
          },
          (i) => {
            list.splice(i, 1);
            markDirty(true);
            renderEditorSkills();
          }
        )
      );

      const grid = document.createElement("div");
      grid.className = "form-grid";
      grid.appendChild(
        createField({
          label: "Category Name",
          value: group.category,
          placeholder: "e.g., Frontend Development",
          onInput: (val) => (group.category = val)
        })
      );
      grid.appendChild(
        createField({
          label: "Skills (comma-separated)",
          value: group.items.join(", "),
          placeholder: "e.g., HTML5, CSS3, JavaScript",
          onInput: (val) => {
            group.items = val
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
          }
        })
      );
      card.appendChild(grid);
      els.editorSkillsList.appendChild(card);
    });
  }

  function renderEditorProjects() {
    els.editorProjectsList.innerHTML = "";
    const list = draftProfile.projects;
    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-editor-state";
      empty.textContent = "No projects yet. Click \"+ Add Project\" to showcase your work.";
      els.editorProjectsList.appendChild(empty);
      return;
    }

    list.forEach((proj, idx) => {
      const card = document.createElement("div");
      card.className = "repeater-item";
      card.appendChild(
        createRepeaterHeader(
          proj.title || `Project #${idx + 1}`,
          idx,
          list.length,
          (i, d) => {
            moveArrayItem(list, i, d);
            markDirty(true);
            renderEditorProjects();
          },
          (i) => {
            list.splice(i, 1);
            markDirty(true);
            renderEditorProjects();
          }
        )
      );

      const topGrid = document.createElement("div");
      topGrid.className = "form-grid";
      topGrid.appendChild(
        createField({
          label: "Project Title",
          value: proj.title,
          placeholder: "e.g., Personal Portfolio",
          onInput: (val) => (proj.title = val)
        })
      );

      // Status select
      const statusGroup = document.createElement("div");
      statusGroup.className = "form-group";
      const statusLabel = document.createElement("label");
      statusLabel.className = "form-label";
      statusLabel.textContent = "Project Status";
      const statusSelect = document.createElement("select");
      statusSelect.className = "form-select";
      ["Completed", "In Progress", "Concept", "Archived"].forEach((optVal) => {
        const opt = document.createElement("option");
        opt.value = optVal;
        opt.textContent = optVal;
        if (proj.status === optVal) opt.selected = true;
        statusSelect.appendChild(opt);
      });
      statusSelect.addEventListener("change", (e) => {
        proj.status = e.target.value;
        markDirty(true);
      });
      statusGroup.appendChild(statusLabel);
      statusGroup.appendChild(statusSelect);
      topGrid.appendChild(statusGroup);
      card.appendChild(topGrid);

      card.appendChild(
        createField({
          label: "Description",
          type: "textarea",
          rows: 3,
          value: proj.description,
          placeholder: "Briefly describe what this project does and what problem it solves.",
          onInput: (val) => (proj.description = val)
        })
      );

      card.appendChild(
        createField({
          label: "Technologies (comma-separated)",
          value: proj.technologies.join(", "),
          placeholder: "e.g., HTML5, CSS3, JavaScript",
          onInput: (val) => {
            proj.technologies = val
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean);
          }
        })
      );

      const linksGrid = document.createElement("div");
      linksGrid.className = "form-grid";
      linksGrid.appendChild(
        createField({
          label: "GitHub URL",
          type: "url",
          value: proj.githubUrl,
          placeholder: "https://github.com/...",
          onInput: (val) => (proj.githubUrl = val)
        })
      );
      linksGrid.appendChild(
        createField({
          label: "Live Demo URL",
          type: "url",
          value: proj.liveUrl,
          placeholder: "https://...",
          onInput: (val) => (proj.liveUrl = val)
        })
      );
      card.appendChild(linksGrid);

      // Project image upload
      const imgGroup = document.createElement("div");
      imgGroup.className = "form-group";
      const imgLbl = document.createElement("label");
      imgLbl.className = "form-label";
      imgLbl.textContent = "Project Cover Image (Optional)";
      imgGroup.appendChild(imgLbl);

      const imgRow = document.createElement("div");
      imgRow.className = "project-image-row";

      const safeImg = sanitizeUrl(proj.image, { allowDataImage: true });
      if (safeImg) {
        const thumb = document.createElement("img");
        thumb.className = "project-thumb-preview";
        thumb.src = safeImg;
        thumb.alt = "Project thumbnail";
        imgRow.appendChild(thumb);
      }

      const uploadLbl = document.createElement("label");
      uploadLbl.className = "btn btn-secondary btn-sm file-btn";
      uploadLbl.textContent = safeImg ? "Replace Image" : "Upload Image";
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/*";
      fileInput.hidden = true;
      fileInput.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          proj.image = await compressImageFile(file, 960, 0.8);
          markDirty(true);
          renderEditorProjects();
        } catch (err) {
          showToast(err.message || "Could not process image.", true);
        }
      });
      uploadLbl.appendChild(fileInput);
      imgRow.appendChild(uploadLbl);

      if (safeImg) {
        const rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "btn btn-ghost-danger btn-sm";
        rmBtn.textContent = "Remove Image";
        rmBtn.addEventListener("click", () => {
          proj.image = "";
          markDirty(true);
          renderEditorProjects();
        });
        imgRow.appendChild(rmBtn);
      }

      imgGroup.appendChild(imgRow);
      card.appendChild(imgGroup);
      els.editorProjectsList.appendChild(card);
    });
  }

  function renderEditorAchievements() {
    els.editorAchievementsList.innerHTML = "";
    const list = draftProfile.achievements;
    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-editor-state";
      empty.textContent = "No achievements yet. Click \"+ Add Achievement\" to add one.";
      els.editorAchievementsList.appendChild(empty);
      return;
    }

    list.forEach((ach, idx) => {
      const card = document.createElement("div");
      card.className = "repeater-item";
      card.appendChild(
        createRepeaterHeader(
          ach.title || `Achievement #${idx + 1}`,
          idx,
          list.length,
          (i, d) => {
            moveArrayItem(list, i, d);
            markDirty(true);
            renderEditorAchievements();
          },
          (i) => {
            list.splice(i, 1);
            markDirty(true);
            renderEditorAchievements();
          }
        )
      );

      const grid = document.createElement("div");
      grid.className = "form-grid";
      grid.appendChild(
        createField({
          label: "Award / Achievement Title",
          value: ach.title,
          placeholder: "e.g., Dean's List",
          onInput: (val) => (ach.title = val)
        })
      );
      grid.appendChild(
        createField({
          label: "Date or Academic Year",
          value: ach.date,
          placeholder: "e.g., 2025 – 2026",
          onInput: (val) => (ach.date = val)
        })
      );
      card.appendChild(grid);

      card.appendChild(
        createField({
          label: "Description",
          type: "textarea",
          rows: 2,
          value: ach.description,
          placeholder: "Brief context about this achievement.",
          onInput: (val) => (ach.description = val)
        })
      );

      els.editorAchievementsList.appendChild(card);
    });
  }

  function renderEditorContactAndResume() {
    const { resume, contact } = draftProfile;

    if (resume && resume.dataUrl) {
      els.editorResumeStatus.textContent = `Stored: ${resume.fileName} (${formatBytes(resume.fileSize)})`;
      els.editorResumeDownloadBtn.hidden = false;
      els.removeResumeBtn.hidden = false;
    } else {
      els.editorResumeStatus.textContent = "No resume uploaded.";
      els.editorResumeDownloadBtn.hidden = true;
      els.removeResumeBtn.hidden = true;
    }

    els.inputEmail.value = contact.email;
    els.inputGithub.value = contact.github;
    els.inputLinkedin.value = contact.linkedin;

    els.editorSocialLinksList.innerHTML = "";
    const links = contact.otherLinks;
    if (links.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-editor-state";
      empty.textContent = "No additional social links.";
      els.editorSocialLinksList.appendChild(empty);
      return;
    }

    links.forEach((lnk, idx) => {
      const card = document.createElement("div");
      card.className = "repeater-item";
      card.appendChild(
        createRepeaterHeader(
          lnk.label || `Link #${idx + 1}`,
          idx,
          links.length,
          (i, d) => {
            moveArrayItem(links, i, d);
            markDirty(true);
            renderEditorContactAndResume();
          },
          (i) => {
            links.splice(i, 1);
            markDirty(true);
            renderEditorContactAndResume();
          }
        )
      );

      const grid = document.createElement("div");
      grid.className = "form-grid";
      grid.appendChild(
        createField({
          label: "Platform / Label",
          value: lnk.label,
          placeholder: "e.g., Portfolio, X, Mastodon",
          onInput: (val) => (lnk.label = val)
        })
      );
      grid.appendChild(
        createField({
          label: "URL",
          type: "url",
          value: lnk.url,
          placeholder: "https://...",
          onInput: (val) => (lnk.url = val)
        })
      );
      card.appendChild(grid);
      els.editorSocialLinksList.appendChild(card);
    });
  }

  function renderEditorAll() {
    renderEditorProfile();
    renderEditorEducation();
    renderEditorSkills();
    renderEditorProjects();
    renderEditorAchievements();
    renderEditorContactAndResume();
    updateStorageIndicator();
  }

  /* ========================================================================
     9. Validation & Save Flow
     ======================================================================== */
  function validateDraft(draft) {
    if (!draft.profile.name.trim()) {
      return "Full Name is required.";
    }
    if (draft.contact.email.trim() && !isValidEmail(draft.contact.email.trim())) {
      return "Please enter a valid email address.";
    }
    const urlChecks = [
      { label: "GitHub URL", value: draft.contact.github },
      { label: "LinkedIn URL", value: draft.contact.linkedin }
    ];
    for (const check of urlChecks) {
      if (check.value.trim() && !sanitizeUrl(check.value)) {
        return `${check.label} must start with https:// or http://.`;
      }
    }
    for (const lnk of draft.contact.otherLinks) {
      if (lnk.url.trim() && !sanitizeUrl(lnk.url)) {
        return `Social link "${lnk.label || "Untitled"}" must start with https:// or http://.`;
      }
    }
    for (const proj of draft.projects) {
      if (proj.githubUrl.trim() && !sanitizeUrl(proj.githubUrl)) {
        return `GitHub URL for "${proj.title || "Untitled Project"}" must start with https:// or http://.`;
      }
      if (proj.liveUrl.trim() && !sanitizeUrl(proj.liveUrl)) {
        return `Live Demo URL for "${proj.title || "Untitled Project"}" must start with https:// or http://.`;
      }
    }
    return null;
  }

  function saveDraftChanges() {
    const errorMsg = validateDraft(draftProfile);
    if (errorMsg) {
      showToast(errorMsg, true);
      return false;
    }
    try {
      savedProfile = ProfileStore.save(draftProfile);
      draftProfile = cloneData(savedProfile);
      markDirty(false);
      updateStorageIndicator();
      setMode("public");
      showToast("Changes saved to your browser.");
      return true;
    } catch (err) {
      if (err && err.name === "QuotaExceededError") {
        showToast("Browser storage limit reached. Try removing or using a smaller PDF/image.", true);
      } else {
        showToast("Failed to save changes to localStorage.", true);
      }
      return false;
    }
  }

  async function cancelEditorChanges() {
    if (isDirty) {
      const ok = await showConfirmModal({
        title: "Discard unsaved changes?",
        message: "You have unsaved edits in the dashboard. Going back will discard them.",
        confirmLabel: "Discard Changes",
        isDanger: true
      });
      if (!ok) return;
    }
    draftProfile = cloneData(savedProfile);
    markDirty(false);
    setMode("public");
  }

  /* ========================================================================
     10. Event Listeners
     ======================================================================== */
  function initEvents() {
    // Mobile menu toggle
    els.mobileMenuToggle.addEventListener("click", () => {
      const isOpen = els.primaryNav.classList.toggle("is-open");
      els.mobileMenuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    els.navList.addEventListener("click", (e) => {
      if (e.target.classList.contains("nav-link")) {
        els.primaryNav.classList.remove("is-open");
        els.mobileMenuToggle.setAttribute("aria-expanded", "false");
      }
    });

    // Public resume download buttons
    els.heroResumeBtn.addEventListener("click", () => {
      const source = activeMode === "preview" ? draftProfile : savedProfile;
      triggerResumeDownload(source.resume);
    });
    els.publicResumeDownloadBtn.addEventListener("click", () => {
      const source = activeMode === "preview" ? draftProfile : savedProfile;
      triggerResumeDownload(source.resume);
    });

    // Open editor
    els.openEditorBtn.addEventListener("click", () => {
      els.primaryNav.classList.remove("is-open");
      els.mobileMenuToggle.setAttribute("aria-expanded", "false");
      draftProfile = cloneData(savedProfile);
      markDirty(false);
      setMode("editor");
    });

    // Editor topbar actions
    els.editorBackBtn.addEventListener("click", cancelEditorChanges);
    els.editorCancelBtn.addEventListener("click", cancelEditorChanges);
    els.editorSaveBtn.addEventListener("click", saveDraftChanges);
    els.editorPreviewBtn.addEventListener("click", () => {
      const errorMsg = validateDraft(draftProfile);
      if (errorMsg) {
        showToast(errorMsg, true);
        return;
      }
      setMode("preview");
    });

    // Preview banner actions
    els.previewBackBtn.addEventListener("click", () => setMode("editor"));
    els.previewSaveBtn.addEventListener("click", saveDraftChanges);

    // Reset demo data
    els.editorResetBtn.addEventListener("click", async () => {
      const ok = await showConfirmModal({
        title: "Reset to demo data?",
        message:
          "This will replace all your saved profile data, projects, and uploaded resume with the original sample content.",
        confirmLabel: "Reset Demo Data",
        isDanger: true
      });
      if (!ok) return;
      savedProfile = ProfileStore.resetToDemo();
      draftProfile = cloneData(savedProfile);
      markDirty(false);
      renderEditorAll();
      renderPublicProfile(savedProfile);
      showToast("Demo data restored.");
    });

    // Editor sidebar tabs
    document.querySelectorAll(".editor-tab").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        const target = tabBtn.dataset.tab;
        document.querySelectorAll(".editor-tab").forEach((b) => b.classList.toggle("is-active", b === tabBtn));
        document.querySelectorAll(".editor-panel").forEach((panel) => {
          const match = panel.dataset.panel === target;
          panel.hidden = !match;
          panel.classList.toggle("is-active", match);
        });
      });
    });

    // Profile inputs
    els.inputName.addEventListener("input", (e) => {
      draftProfile.profile.name = e.target.value;
      if (!draftProfile.profile.photo) {
        els.editorPhotoFallback.textContent = getInitials(e.target.value || "Your Name");
      }
      markDirty(true);
    });
    els.inputHeadline.addEventListener("input", (e) => {
      draftProfile.profile.headline = e.target.value;
      markDirty(true);
    });
    els.inputIntro.addEventListener("input", (e) => {
      draftProfile.profile.intro = e.target.value;
      markDirty(true);
    });
    els.inputAbout.addEventListener("input", (e) => {
      draftProfile.profile.about = e.target.value;
      markDirty(true);
    });

    // Profile photo upload & remove
    els.inputPhotoFile.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        draftProfile.profile.photo = await compressImageFile(file, 600, 0.84);
        markDirty(true);
        renderEditorProfile();
        showToast("Photo ready. Click Save Changes to publish.");
      } catch (err) {
        showToast(err.message || "Could not load photo.", true);
      }
      e.target.value = "";
    });
    els.removePhotoBtn.addEventListener("click", () => {
      draftProfile.profile.photo = "";
      markDirty(true);
      renderEditorProfile();
    });

    // Add repeater items
    els.addEducationBtn.addEventListener("click", () => {
      draftProfile.education.push({
        id: createId("edu"),
        degree: "",
        institution: "",
        period: "",
        details: ""
      });
      markDirty(true);
      renderEditorEducation();
    });

    els.addSkillGroupBtn.addEventListener("click", () => {
      draftProfile.skills.push({
        id: createId("skill"),
        category: "",
        items: []
      });
      markDirty(true);
      renderEditorSkills();
    });

    els.addProjectBtn.addEventListener("click", () => {
      draftProfile.projects.push({
        id: createId("proj"),
        title: "",
        description: "",
        technologies: [],
        image: "",
        githubUrl: "",
        liveUrl: "",
        status: "In Progress"
      });
      markDirty(true);
      renderEditorProjects();
    });

    els.addAchievementBtn.addEventListener("click", () => {
      draftProfile.achievements.push({
        id: createId("ach"),
        title: "",
        description: "",
        date: ""
      });
      markDirty(true);
      renderEditorAchievements();
    });

    // Resume upload / download / remove
    els.inputResumeFile.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        draftProfile.resume = await readPdfFile(file);
        markDirty(true);
        renderEditorContactAndResume();
        showToast("Resume PDF loaded. Click Save Changes to publish.");
      } catch (err) {
        showToast(err.message || "Could not load PDF.", true);
      }
      e.target.value = "";
    });
    els.editorResumeDownloadBtn.addEventListener("click", () => {
      triggerResumeDownload(draftProfile.resume);
    });
    els.removeResumeBtn.addEventListener("click", () => {
      draftProfile.resume = null;
      markDirty(true);
      renderEditorContactAndResume();
    });

    // Contact inputs
    els.inputEmail.addEventListener("input", (e) => {
      draftProfile.contact.email = e.target.value;
      markDirty(true);
    });
    els.inputGithub.addEventListener("input", (e) => {
      draftProfile.contact.github = e.target.value;
      markDirty(true);
    });
    els.inputLinkedin.addEventListener("input", (e) => {
      draftProfile.contact.linkedin = e.target.value;
      markDirty(true);
    });
    els.addSocialLinkBtn.addEventListener("click", () => {
      draftProfile.contact.otherLinks.push({
        id: createId("link"),
        label: "",
        url: ""
      });
      markDirty(true);
      renderEditorContactAndResume();
    });
  }

  /* ========================================================================
     11. Initialize App
     ======================================================================== */
  initEvents();
  renderPublicProfile(savedProfile);
})();
