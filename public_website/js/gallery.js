(function () {
  const { apiFetch, escapeHtml, renderSkeletonCards } = window.PerfectdocPublic;

  let categories = [];
  let loadedImages = [];
  let currentCategorySlug = "all";
  let currentPage = 1;
  let totalImages = 0;
  let hasNextPage = false;
  let lightboxIndex = 0;

  function renderCategoryFilters() {
    const el = document.getElementById("gallery-category-filters");
    if (!el) return;
    const pills = [{ slug: "all", name: "All Images" }, ...categories];
    el.innerHTML = pills
      .map((cat) => {
        const active = currentCategorySlug === cat.slug;
        const cls = active
          ? "bg-royal-blue text-white border-royal-blue"
          : "bg-surface text-pure-black border-outline hover:border-royal-blue hover:text-royal-blue";
        return `<button type="button" data-slug="${escapeHtml(cat.slug)}" class="gal-filter-btn px-4 py-2 rounded-full border text-xs font-label font-semibold transition-colors ${cls}">${escapeHtml(cat.name)}</button>`;
      })
      .join("");

    el.querySelectorAll(".gal-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentCategorySlug = btn.dataset.slug;
        currentPage = 1;
        loadedImages = [];
        renderCategoryFilters();
        loadImages(false);
      });
    });
  }

  function updateCountLabel() {
    const label = document.getElementById("gallery-count-label");
    if (!label) return;
    if (totalImages === 0) {
      label.textContent = "0 images";
    } else {
      label.textContent = `Showing ${loadedImages.length} of ${totalImages} images`;
    }
  }

  function openLightbox(index) {
    if (!loadedImages.length) return;
    lightboxIndex = (index + loadedImages.length) % loadedImages.length;
    const img = loadedImages[lightboxIndex];
    const lb = document.getElementById("gallery-lightbox");
    document.getElementById("lightbox-title").textContent = img.title || "Perfectdoc Gallery";
    document.getElementById("lightbox-category").textContent = img.category_name || "";
    const imgEl = document.getElementById("lightbox-img");
    imgEl.src = img.image_url;
    imgEl.alt = img.title || "Perfectdoc gallery image";
    const descEl = document.getElementById("lightbox-desc");
    descEl.textContent = img.description || "";
    descEl.hidden = !img.description;
    lb.hidden = false;
  }

  function closeLightbox() {
    const lb = document.getElementById("gallery-lightbox");
    if (lb) lb.hidden = true;
  }

  function renderImages() {
    const grid = document.getElementById("gallery-grid-container");
    const loadMoreWrap = document.getElementById("gallery-load-more-wrap");
    if (!grid) return;

    if (loadedImages.length === 0) {
      grid.innerHTML = `
        <div class="bg-surface-container-low border border-outline-variant rounded-2xl p-12 text-center space-y-3">
          <span class="material-symbols-outlined text-5xl text-muted-grey">image_not_supported</span>
          <h3 class="font-title text-lg font-semibold text-pure-black">No Gallery Images Available Yet</h3>
          <p class="text-sm text-muted-grey max-w-md mx-auto">Photos uploaded by the Perfectdoc team will appear here. Visit our center in Dhakol, Zirakpur or contact us for any assistance.</p>
          <a href="/contact" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-royal-blue text-white text-sm font-label font-semibold">Contact Us</a>
        </div>`;
      if (loadMoreWrap) loadMoreWrap.hidden = true;
      return;
    }

    grid.innerHTML = `
      <div class="gallery-masonry">
        ${loadedImages
          .map(
            (img, idx) => `
          <article class="gallery-masonry-item bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow group">
            <button type="button" data-index="${idx}" class="gallery-open-btn w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue">
              <div class="bg-surface-container-low overflow-hidden">
                <img
                  src="${escapeHtml(img.image_url)}"
                  alt="${escapeHtml(img.title || "Perfectdoc gallery image")}"
                  loading="lazy"
                  onerror="this.onerror=null;this.src='/assets/images/office-team.png';"
                  class="w-full h-auto object-cover group-hover:scale-[1.02] transition-transform duration-300"
                >
              </div>
              <div class="p-4 space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="font-title text-sm font-semibold text-pure-black truncate">${escapeHtml(img.title)}</h3>
                  <span class="px-2.5 py-0.5 rounded-full bg-light-blue text-royal-blue text-[11px] font-label font-semibold shrink-0">${escapeHtml(img.category_name)}</span>
                </div>
                ${img.description ? `<p class="text-xs text-muted-grey line-clamp-2">${escapeHtml(img.description)}</p>` : ""}
              </div>
            </button>
          </article>
        `
          )
          .join("")}
      </div>
    `;

    grid.querySelectorAll(".gallery-open-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        openLightbox(Number(btn.dataset.index));
      });
    });

    if (loadMoreWrap) {
      loadMoreWrap.hidden = !hasNextPage;
    }
  }

  async function loadImages(append = false) {
    const grid = document.getElementById("gallery-grid-container");
    const loadBtn = document.getElementById("gallery-load-more-btn");
    if (!append && grid) {
      grid.innerHTML = renderSkeletonCards(6);
    }
    if (loadBtn) {
      loadBtn.disabled = true;
    }

    try {
      const qs = new URLSearchParams({ page: String(currentPage), per_page: "9" });
      if (currentCategorySlug !== "all") {
        qs.set("category_slug", currentCategorySlug);
      }
      const res = await apiFetch(`/gallery?${qs.toString()}`);
      const batch = res.data || [];
      loadedImages = append ? [...loadedImages, ...batch] : batch;
      totalImages = res.meta?.total ?? loadedImages.length;
      hasNextPage = Boolean(res.meta?.has_next);
      updateCountLabel();
      renderImages();
    } catch (_) {
      if (grid) {
        grid.innerHTML = `<div class="p-8 rounded-xl bg-red-50 text-red-800 text-sm text-center">Unable to load gallery images right now. Please try again shortly.</div>`;
      }
    } finally {
      if (loadBtn) {
        loadBtn.disabled = false;
      }
    }
  }

  async function initGallery() {
    document.getElementById("lightbox-close")?.addEventListener("click", closeLightbox);
    document.getElementById("lightbox-prev")?.addEventListener("click", () => openLightbox(lightboxIndex - 1));
    document.getElementById("lightbox-next")?.addEventListener("click", () => openLightbox(lightboxIndex + 1));
    document.getElementById("gallery-lightbox")?.addEventListener("click", (e) => {
      if (e.target.id === "gallery-lightbox") closeLightbox();
    });
    document.addEventListener("keydown", (e) => {
      const lb = document.getElementById("gallery-lightbox");
      if (!lb || lb.hidden) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") openLightbox(lightboxIndex - 1);
      if (e.key === "ArrowRight") openLightbox(lightboxIndex + 1);
    });

    document.getElementById("gallery-load-more-btn")?.addEventListener("click", () => {
      currentPage += 1;
      loadImages(true);
    });

    try {
      const catRes = await apiFetch("/gallery/categories");
      categories = catRes.data || [];
    } catch (_) {
      categories = [];
    }
    renderCategoryFilters();
    loadImages(false);
  }

  document.addEventListener("DOMContentLoaded", initGallery);
})();
