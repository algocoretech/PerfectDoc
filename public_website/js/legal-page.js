/**
 * Dynamic loader for Perfectdoc public legal pages (Privacy, Refund, Terms, Cookie, Disclaimer).
 */
(function () {
  const { apiFetch, escapeHtml } = window.PerfectdocPublic;

  function renderContent(raw) {
    const trimmed = (raw || "").trim();
    if (!trimmed) {
      return "<p>This policy document is being updated. Please check back shortly or contact support@perfectdoc.in.</p>";
    }
    // If content contains sanitized HTML tags (e.g. <p>, <h2>, <ul>), inject directly (already sanitized server-side)
    if (/<(?:p|h2|h3|h4|ul|ol|li|br|blockquote)\b/i.test(trimmed)) {
      return trimmed;
    }
    // Otherwise convert plain-text paragraphs cleanly
    return trimmed
      .split(/\n{2,}/)
      .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }

  async function initLegalPage() {
    const slug = document.body.dataset.legalSlug;
    if (!slug) return;

    const titleEl = document.getElementById("legal-doc-title");
    const updatedEl = document.getElementById("legal-doc-updated");
    const bodyEl = document.getElementById("legal-doc-body");

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="space-y-4">
          <div class="h-6 w-1/3 skeleton-box"></div>
          <div class="h-4 w-full skeleton-box"></div>
          <div class="h-4 w-5/6 skeleton-box"></div>
          <div class="h-6 w-1/4 skeleton-box mt-6"></div>
          <div class="h-4 w-full skeleton-box"></div>
        </div>`;
    }

    try {
      const res = await apiFetch(`/legal-documents/${encodeURIComponent(slug)}`);
      const doc = res.data || {};
      if (titleEl && doc.title) titleEl.textContent = doc.title;
      if (updatedEl && doc.updated_at) {
        const d = new Date(doc.updated_at.endsWith("Z") ? doc.updated_at : `${doc.updated_at}Z`);
        if (!Number.isNaN(d.getTime())) {
          updatedEl.textContent = `Last updated: ${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;
        }
      }
      if (bodyEl) {
        bodyEl.innerHTML = renderContent(doc.content);
      }
    } catch (_) {
      if (bodyEl) {
        bodyEl.innerHTML = `<p>Unable to load this document right now. Please contact <a href="mailto:support@perfectdoc.in">support@perfectdoc.in</a>.</p>`;
      }
    }
  }

  document.addEventListener("DOMContentLoaded", initLegalPage);
})();
