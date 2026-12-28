(function () {
  const { apiFetch, escapeHtml, renderSkeletonCards } = window.PerfectdocPublic;

  const division = document.body.dataset.division || "document";
  const isDoc = division === "document";

  let allCategories = [];
  let allServices = [];
  let activeCategorySlug = new URLSearchParams(window.location.search).get("category") || "all";

  function openServiceModal(svc) {
    const modal = document.getElementById("service-detail-modal");
    if (!modal) return;
    document.getElementById("service-modal-cat").textContent = svc.category_name || "";
    document.getElementById("service-modal-title").textContent = svc.name || "";
    document.getElementById("service-modal-desc").textContent =
      svc.detailed_description || svc.short_description || "Contact our team for complete guidance and document checklist.";
    document.getElementById("service-modal-inquire").href =
      `/contact?division=${encodeURIComponent(svc.division)}&category_id=${encodeURIComponent(svc.category_id)}&service_id=${encodeURIComponent(svc.id)}#inquiry-form`;
    modal.hidden = false;
  }

  function closeServiceModal() {
    const modal = document.getElementById("service-detail-modal");
    if (modal) modal.hidden = true;
  }

  function renderCategories() {
    const el = document.getElementById("division-categories-grid");
    if (!el) return;
    if (allCategories.length === 0) {
      el.innerHTML = `<div class="bg-surface border border-outline-variant rounded-xl p-8 text-center text-sm text-muted-grey">No active categories found.</div>`;
      return;
    }

    const iconCls = isDoc ? "bg-light-blue text-royal-blue" : "bg-light-orange text-travel-orange";
    const linkCls = isDoc ? "text-royal-blue" : "text-travel-orange-dark";

    el.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${allCategories
          .map(
            (cat, idx) => `
          <article class="bg-surface border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-4 hover:border-royal-blue/40 transition-all">
            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <div class="w-11 h-11 rounded-xl ${iconCls} flex items-center justify-center">
                  <span class="material-symbols-outlined">${escapeHtml(cat.icon || "folder")}</span>
                </div>
                <span class="px-2.5 py-1 rounded-full bg-surface-container-low border border-outline-variant text-xs font-label text-muted-grey">Category ${idx + 1}</span>
              </div>
              <h3 class="font-title text-lg font-semibold text-pure-black">${escapeHtml(cat.name)}</h3>
              <p class="text-sm text-muted-grey leading-relaxed">${escapeHtml(cat.description)}</p>
            </div>
            <button type="button" data-filter-slug="${escapeHtml(cat.slug)}" class="cat-jump-btn inline-flex items-center gap-1.5 font-label text-sm font-semibold ${linkCls} hover:underline text-left">
              <span>Explore Services</span>
              <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </article>
        `
          )
          .join("")}
      </div>
    `;

    el.querySelectorAll(".cat-jump-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategorySlug = btn.dataset.filterSlug;
        renderFilterPills();
        renderServices();
        document.getElementById("available-services")?.scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  function renderFilterPills() {
    const el = document.getElementById("service-filter-pills");
    if (!el) return;

    const pills = [{ slug: "all", name: "All Services" }, ...allCategories];
    el.innerHTML = pills
      .map((item) => {
        const active = activeCategorySlug === item.slug;
        const cls = active
          ? "bg-royal-blue text-white border-royal-blue"
          : "bg-surface text-pure-black border-outline hover:border-royal-blue hover:text-royal-blue";
        return `<button type="button" data-slug="${escapeHtml(item.slug)}" class="service-pill px-4 py-2 rounded-full border text-xs font-label font-semibold transition-colors ${cls}">${escapeHtml(item.name)}</button>`;
      })
      .join("");

    el.querySelectorAll(".service-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategorySlug = btn.dataset.slug;
        renderFilterPills();
        renderServices();
      });
    });
  }

  function renderServices() {
    const el = document.getElementById("division-services-grid");
    if (!el) return;

    const filtered =
      activeCategorySlug === "all"
        ? allServices
        : allServices.filter((s) => s.category_slug === activeCategorySlug);

    if (filtered.length === 0) {
      el.innerHTML = `
        <div class="bg-surface-container-low border border-outline-variant rounded-xl p-10 text-center space-y-3">
          <span class="material-symbols-outlined text-4xl text-muted-grey">search_off</span>
          <h3 class="font-title text-lg font-semibold text-pure-black">No Services Listed in This Category</h3>
          <p class="text-sm text-muted-grey">You can still send an inquiry and our team will assist you directly.</p>
          <a href="/contact?division=${encodeURIComponent(division)}#inquiry-form" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-royal-blue text-white text-sm font-label font-semibold">Send Inquiry</a>
        </div>`;
      return;
    }

    const badgeCls = isDoc ? "bg-light-blue text-royal-blue" : "bg-light-orange text-on-light-orange";

    el.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${filtered
          .map(
            (svc) => `
          <article class="bg-surface border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-5 hover:border-royal-blue/40 transition-all">
            <div class="space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div class="w-10 h-10 rounded-lg bg-surface-container-low border border-outline-variant flex items-center justify-center text-royal-blue">
                  <span class="material-symbols-outlined text-[20px]">${escapeHtml(svc.icon || "task_alt")}</span>
                </div>
                <span class="px-2.5 py-1 rounded-full text-xs font-label font-semibold ${badgeCls}">${escapeHtml(svc.category_name)}</span>
              </div>
              <h3 class="font-title text-base font-semibold text-pure-black">${escapeHtml(svc.name)}</h3>
              <p class="text-sm text-muted-grey leading-relaxed">${escapeHtml(svc.short_description)}</p>
            </div>
            <div class="flex items-center justify-between gap-3 pt-2 border-t border-outline-variant/60">
              <button type="button" data-service-id="${svc.id}" class="view-service-btn text-xs font-label font-semibold text-muted-grey hover:text-royal-blue">
                View Details &rarr;
              </button>
              <a href="/contact?division=${encodeURIComponent(svc.division)}&category_id=${encodeURIComponent(svc.category_id)}&service_id=${encodeURIComponent(svc.id)}#inquiry-form" class="px-3.5 py-2 rounded-[8px] bg-royal-blue hover:bg-royal-blue-hover text-white text-xs font-label font-semibold transition-colors">
                Send Inquiry
              </a>
            </div>
          </article>
        `
          )
          .join("")}
      </div>
    `;

    el.querySelectorAll(".view-service-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.serviceId);
        const svc = allServices.find((item) => item.id === id);
        if (svc) openServiceModal(svc);
      });
    });
  }

  async function initPage() {
    const catEl = document.getElementById("division-categories-grid");
    const svcEl = document.getElementById("division-services-grid");
    if (catEl) catEl.innerHTML = renderSkeletonCards(6);
    if (svcEl) svcEl.innerHTML = renderSkeletonCards(6);

    document.getElementById("service-modal-close")?.addEventListener("click", closeServiceModal);
    document.getElementById("service-modal-cancel")?.addEventListener("click", closeServiceModal);
    document.getElementById("service-detail-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "service-detail-modal") closeServiceModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeServiceModal();
    });

    try {
      const [catRes, svcRes] = await Promise.all([
        apiFetch(`/categories?division=${encodeURIComponent(division)}`),
        apiFetch(`/services?division=${encodeURIComponent(division)}&per_page=100`),
      ]);
      allCategories = catRes.data || [];
      allServices = svcRes.data || [];
      renderCategories();
      renderFilterPills();
      renderServices();
    } catch (_) {
      if (catEl) catEl.innerHTML = `<div class="p-6 rounded-xl bg-red-50 text-red-800 text-sm">Unable to load categories right now.</div>`;
      if (svcEl) svcEl.innerHTML = `<div class="p-6 rounded-xl bg-red-50 text-red-800 text-sm">Unable to load services right now.</div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", initPage);
})();
