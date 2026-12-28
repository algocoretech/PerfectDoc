(function () {
  const { apiFetch, escapeHtml, renderFaqs, renderSkeletonCards } = window.PerfectdocPublic;

  function renderCategoryGrid(container, categories, division) {
    if (!container) return;
    if (!categories || categories.length === 0) {
      container.innerHTML = `
        <div class="bg-surface border border-outline-variant rounded-xl p-8 text-center text-sm text-muted-grey">
          No active ${escapeHtml(division)} categories are currently listed. Please <a href="/contact" class="text-royal-blue underline">contact us</a> for assistance.
        </div>`;
      return;
    }

    const isDoc = division === "document";
    const iconWrap = isDoc ? "bg-light-blue text-royal-blue" : "bg-light-orange text-travel-orange";
    const linkColor = isDoc ? "text-royal-blue" : "text-travel-orange-dark";
    const targetPage = isDoc ? "/document-services" : "/travel-services";

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${categories
          .map(
            (cat) => `
          <article class="bg-surface border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-4 hover:border-royal-blue/40 hover:shadow-sm transition-all">
            <div class="space-y-3">
              <div class="w-11 h-11 rounded-xl ${iconWrap} flex items-center justify-center">
                <span class="material-symbols-outlined">${escapeHtml(cat.icon || "folder")}</span>
              </div>
              <h4 class="font-title text-lg font-semibold text-pure-black">${escapeHtml(cat.name)}</h4>
              <p class="text-sm text-muted-grey leading-relaxed">${escapeHtml(cat.description)}</p>
            </div>
            <a href="${targetPage}?category=${encodeURIComponent(cat.slug)}" class="inline-flex items-center gap-1.5 font-label text-sm font-semibold ${linkColor} hover:underline">
              <span>Explore Service</span>
              <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
            </a>
          </article>
        `
          )
          .join("")}
      </div>
    `;
  }

  function renderFeaturedServices(container, services) {
    if (!container) return;
    if (!services || services.length === 0) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${services
          .map((svc) => {
            const isDoc = svc.division === "document";
            const badgeCls = isDoc
              ? "bg-light-blue text-royal-blue"
              : "bg-light-orange text-on-light-orange";
            return `
            <article class="bg-surface border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-4">
              <div class="space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2.5 py-1 rounded-full text-xs font-label font-semibold ${badgeCls}">
                    ${escapeHtml(svc.category_name)}
                  </span>
                </div>
                <h4 class="font-title text-base font-semibold text-pure-black">${escapeHtml(svc.name)}</h4>
                <p class="text-sm text-muted-grey leading-relaxed">${escapeHtml(svc.short_description)}</p>
              </div>
              <a href="/contact?division=${encodeURIComponent(svc.division)}&category_id=${encodeURIComponent(svc.category_id)}&service_id=${encodeURIComponent(svc.id)}#inquiry-form" class="inline-flex items-center gap-1.5 font-label text-sm font-semibold text-royal-blue hover:underline">
                <span>Send Inquiry</span>
                <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
              </a>
            </article>`;
          })
          .join("")}
      </div>
    `;
  }

  function renderGalleryPreview(container, images) {
    if (!container) return;
    if (!images || images.length === 0) {
      const fallback = [
        { title: "Service Center Desk", category_name: "Office & Workspace", image_url: "/assets/images/office-team.png" },
        { title: "Documentation Support", category_name: "Document Services", image_url: "/assets/images/doc-desk.png" },
        { title: "Travel & Visa Desk", category_name: "Travel Services", image_url: "/assets/images/travel-hero.png" },
        { title: "Customer Assistance", category_name: "Customer Assistance", image_url: "/assets/images/gallery-support.png" },
      ];
      images = fallback;
    }

    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        ${images
          .slice(0, 4)
          .map(
            (img) => `
          <a href="/gallery" class="group bg-surface border border-outline-variant rounded-xl overflow-hidden hover:shadow-md transition-all">
            <div class="aspect-[4/3] bg-surface-container-low overflow-hidden">
              <img src="${escapeHtml(img.image_url)}" alt="${escapeHtml(img.title || "Perfectdoc gallery")}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
            </div>
            <div class="p-4">
              <p class="font-title text-sm font-semibold text-pure-black truncate">${escapeHtml(img.title || "Center Highlight")}</p>
              <p class="text-xs text-muted-grey mt-0.5">${escapeHtml(img.category_name || "Gallery")}</p>
            </div>
          </a>`
          )
          .join("")}
      </div>
    `;
  }

  async function initHome() {
    const docEl = document.getElementById("home-document-categories");
    const travelEl = document.getElementById("home-travel-categories");
    const featEl = document.getElementById("home-featured-services");
    const galleryEl = document.getElementById("home-gallery-preview");
    const faqsEl = document.getElementById("home-faqs-list");

    if (docEl) docEl.innerHTML = renderSkeletonCards(6);
    if (travelEl) travelEl.innerHTML = renderSkeletonCards(6);
    if (featEl) featEl.innerHTML = renderSkeletonCards(3);
    if (galleryEl) galleryEl.innerHTML = renderSkeletonCards(4, "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4");
    if (faqsEl) faqsEl.innerHTML = `<div class="h-16 skeleton-box"></div><div class="h-16 skeleton-box"></div><div class="h-16 skeleton-box"></div>`;

    try {
      const [catRes, svcRes, galRes, faqRes] = await Promise.all([
        apiFetch("/categories"),
        apiFetch("/services?featured=true&per_page=6"),
        apiFetch("/gallery?per_page=4"),
        apiFetch("/faqs?page_type=home"),
      ]);

      const categories = catRes.data || [];
      renderCategoryGrid(docEl, categories.filter((c) => c.division === "document"), "document");
      renderCategoryGrid(travelEl, categories.filter((c) => c.division === "travel"), "travel");
      renderFeaturedServices(featEl, svcRes.data || []);
      renderGalleryPreview(galleryEl, galRes.data || []);
      renderFaqs(faqsEl, faqRes.data || [], true);
    } catch (_) {
      if (docEl) docEl.innerHTML = `<div class="p-6 rounded-xl bg-red-50 text-red-800 text-sm">Unable to load document categories right now.</div>`;
      if (travelEl) travelEl.innerHTML = `<div class="p-6 rounded-xl bg-red-50 text-red-800 text-sm">Unable to load travel categories right now.</div>`;
      if (faqsEl) faqsEl.innerHTML = `<div class="p-6 rounded-xl bg-red-50 text-red-800 text-sm">Unable to load FAQs right now.</div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", initHome);
})();
