import {
  requireAdminSession,
  adminApiFetch,
  escapeHtml,
  formatDateTime,
  showToast,
} from "./admin-common.js";

const DOC_SLUGS = [
  { slug: "privacy-policy", label: "Privacy Policy" },
  { slug: "refund-cancellation-policy", label: "Refund & Cancellation" },
  { slug: "terms-and-conditions", label: "Terms & Conditions" },
  { slug: "cookie-policy", label: "Cookie Policy" },
  { slug: "disclaimer", label: "Disclaimer" },
];

let docsMap = {};
let activeSlug = "privacy-policy";

function renderTabs() {
  const wrap = document.getElementById("legal-tabs");
  wrap.innerHTML = DOC_SLUGS.map((item) => {
    const active = item.slug === activeSlug;
    const cls = active
      ? "bg-royal-blue text-white"
      : "border border-outline text-pure-black hover:bg-surface-container-low";
    return `<button type="button" data-doc-slug="${item.slug}" class="legal-tab-btn px-4 py-2 rounded-full text-xs font-label font-semibold transition-colors ${cls}">${escapeHtml(item.label)}</button>`;
  }).join("");

  wrap.querySelectorAll(".legal-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSlug = btn.dataset.docSlug;
      renderTabs();
      loadEditorForActiveSlug();
    });
  });
}

function loadEditorForActiveSlug() {
  const metaItem = DOC_SLUGS.find((d) => d.slug === activeSlug);
  const doc = docsMap[activeSlug] || {
    slug: activeSlug,
    title: metaItem?.label || activeSlug,
    content: "",
    is_active: true,
    updated_at: null,
  };

  document.getElementById("legal-editor-heading").textContent = doc.title;
  document.getElementById("legal-editor-meta").textContent = doc.updated_at
    ? `Last updated: ${formatDateTime(doc.updated_at)}`
    : "Not yet saved";
  document.getElementById("legal-slug-badge").textContent = doc.slug;
  document.getElementById("legal-public-path").textContent = `/${doc.slug}`;
  document.getElementById("legal-title-input").value = doc.title || "";
  document.getElementById("legal-content-input").value = doc.content || "";
  document.getElementById("legal-is-active").checked = Boolean(doc.is_active);
}

async function fetchAllDocs() {
  const res = await adminApiFetch("/legal-documents");
  docsMap = {};
  (res.data || []).forEach((d) => {
    docsMap[d.slug] = d;
  });
  renderTabs();
  loadEditorForActiveSlug();
}

async function initLegalDocsPage() {
  const profile = await requireAdminSession("legal-documents", "Legal Documents");
  if (!profile) return;

  await fetchAllDocs().catch((err) => showToast(err.message, "error"));

  document.getElementById("legal-doc-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("legal-save-btn");
    btn.disabled = true;
    try {
      const payload = {
        title: document.getElementById("legal-title-input").value.trim(),
        content: document.getElementById("legal-content-input").value,
        is_active: document.getElementById("legal-is-active").checked,
      };
      const res = await adminApiFetch(`/legal-documents/${encodeURIComponent(activeSlug)}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      docsMap[activeSlug] = res.data;
      loadEditorForActiveSlug();
      showToast("Legal document saved and published.", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("legal-preview-btn").addEventListener("click", () => {
    const title = document.getElementById("legal-title-input").value.trim();
    const raw = document.getElementById("legal-content-input").value.trim();
    document.getElementById("legal-preview-title").textContent = title || "Preview";
    const bodyEl = document.getElementById("legal-preview-body");
    if (/<(?:p|h2|h3|h4|ul|ol|li|br|blockquote)\b/i.test(raw)) {
      bodyEl.innerHTML = raw;
    } else {
      bodyEl.innerHTML = raw
        .split(/\n{2,}/)
        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
        .join("");
    }
    document.getElementById("legal-preview-modal").hidden = false;
  });

  document.getElementById("legal-preview-close").addEventListener("click", () => {
    document.getElementById("legal-preview-modal").hidden = true;
  });
}

document.addEventListener("DOMContentLoaded", initLegalDocsPage);
