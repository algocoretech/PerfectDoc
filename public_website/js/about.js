(function () {
  const { apiFetch, escapeHtml, renderSkeletonCards } = window.PerfectdocPublic;

  async function initAbout() {
    const container = document.getElementById("about-gallery-preview");
    if (!container) return;
    container.innerHTML = renderSkeletonCards(4, "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4");

    let images = [];
    try {
      const res = await apiFetch("/gallery?per_page=4");
      images = res.data || [];
    } catch (_) {
      images = [];
    }

    if (images.length === 0) {
      images = [
        { title: "Service Center Desk", category_name: "Office & Workspace", image_url: "/assets/images/office-team.png" },
        { title: "Documentation Support", category_name: "Document Services", image_url: "/assets/images/doc-desk.png" },
        { title: "Travel & Visa Desk", category_name: "Travel Services", image_url: "/assets/images/travel-hero.png" },
        { title: "Customer Assistance", category_name: "Customer Assistance", image_url: "/assets/images/gallery-support.png" },
      ];
    }

    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        ${images
          .slice(0, 4)
          .map(
            (img) => `
          <a href="/gallery" class="group bg-surface border border-outline-variant rounded-xl overflow-hidden hover:shadow-md transition-all">
            <div class="aspect-[4/3] bg-surface-container-low overflow-hidden">
              <img src="${escapeHtml(img.image_url)}" alt="${escapeHtml(img.title || "Perfectdoc work")}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
            </div>
            <div class="p-4">
              <p class="font-title text-sm font-semibold text-pure-black truncate">${escapeHtml(img.title)}</p>
              <p class="text-xs text-muted-grey mt-0.5">${escapeHtml(img.category_name)}</p>
            </div>
          </a>`
          )
          .join("")}
      </div>
    `;
  }

  document.addEventListener("DOMContentLoaded", initAbout);
})();
