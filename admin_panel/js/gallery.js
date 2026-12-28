import {
  requireAdminSession,
  adminApiFetch,
  uploadWithProgress,
  escapeHtml,
  showToast,
  confirmDialog,
} from "./admin-common.js";

const MAX_BYTES = 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

let categories = [];
let images = [];
let viewMode = "grid";
let sourceMode = "upload";

function setSourceMode(mode) {
  sourceMode = mode;
  const upBtn = document.getElementById("mode-upload-btn");
  const urlBtn = document.getElementById("mode-url-btn");
  const upPanel = document.getElementById("gal-upload-panel");
  const urlPanel = document.getElementById("gal-url-panel");

  if (mode === "upload") {
    upBtn.className = "py-2 rounded-lg text-xs font-label font-semibold bg-royal-blue text-white";
    urlBtn.className = "py-2 rounded-lg text-xs font-label font-semibold text-pure-black";
    upPanel.hidden = false;
    urlPanel.hidden = true;
  } else {
    urlBtn.className = "py-2 rounded-lg text-xs font-label font-semibold bg-royal-blue text-white";
    upBtn.className = "py-2 rounded-lg text-xs font-label font-semibold text-pure-black";
    urlPanel.hidden = false;
    upPanel.hidden = true;
  }
}

function populateCategorySelects() {
  const filterSel = document.getElementById("gal-filter-cat");
  const modalSel = document.getElementById("gal-img-category");
  const prevFilter = filterSel.value;

  filterSel.innerHTML = `<option value="">All Categories</option>` +
    categories.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  if (prevFilter) filterSel.value = prevFilter;

  modalSel.innerHTML = categories.length
    ? categories.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("")
    : `<option value="">Create a category first</option>`;
}

function renderCategoriesList() {
  const wrap = document.getElementById("gal-cats-list");
  if (!categories.length) {
    wrap.innerHTML = `<div class="p-6 text-center text-sm text-muted-grey">No gallery categories yet.</div>`;
    return;
  }
  wrap.innerHTML = categories
    .map(
      (c) => `
    <div class="p-3.5 flex items-center justify-between gap-3 bg-surface">
      <div>
        <p class="text-sm font-semibold text-pure-black">${escapeHtml(c.name)} <span class="text-xs font-normal text-muted-grey">(#${c.display_order})</span></p>
        <p class="text-xs text-muted-grey">${c.image_count} images · ${c.is_active ? "Active" : "Inactive"}</p>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" data-edit-gal-cat="${c.id}" class="px-3 py-1 rounded-lg border border-outline text-xs font-label font-semibold">Edit</button>
        <button type="button" data-del-gal-cat="${c.id}" class="px-3 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-label font-semibold">Delete</button>
      </div>
    </div>`
    )
    .join("");

  wrap.querySelectorAll("[data-edit-gal-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = categories.find((c) => c.id === Number(btn.dataset.editGalCat));
      if (!cat) return;
      document.getElementById("gal-cat-id").value = String(cat.id);
      document.getElementById("gal-cat-name").value = cat.name;
      document.getElementById("gal-cat-order").value = cat.display_order;
      document.getElementById("gal-cat-active").checked = Boolean(cat.is_active);
    });
  });

  wrap.querySelectorAll("[data-del-gal-cat]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const cat = categories.find((c) => c.id === Number(btn.dataset.delGalCat));
      if (!cat) return;
      const ok = await confirmDialog({
        title: "Delete Gallery Category?",
        message: `Deleting "${cat.name}" will also remove its ${cat.image_count} images.`,
      });
      if (!ok) return;
      try {
        await adminApiFetch(`/gallery/categories/${cat.id}`, { method: "DELETE" });
        showToast("Gallery category deleted.", "success");
        await loadAll();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}

function renderImages() {
  const wrap = document.getElementById("gal-content-wrap");
  if (!images.length) {
    wrap.innerHTML = `
      <div class="bg-surface border border-outline-variant rounded-2xl p-12 text-center space-y-2">
        <span class="material-symbols-outlined text-4xl text-muted-grey">image</span>
        <h3 class="font-title text-base font-semibold">No Gallery Images Found</h3>
        <p class="text-xs text-muted-grey">Upload an image or add an external image URL to showcase your center.</p>
      </div>`;
    return;
  }

  if (viewMode === "grid") {
    wrap.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        ${images
          .map(
            (img) => `
          <article class="bg-surface border border-outline-variant rounded-2xl overflow-hidden flex flex-col justify-between">
            <div class="aspect-[16/10] bg-surface-container-low overflow-hidden relative">
              <img src="${escapeHtml(img.image_url)}" alt="${escapeHtml(img.title)}" loading="lazy" onerror="this.src='/assets/logo.jpeg'" class="w-full h-full object-cover">
              <span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-surface/90 text-pure-black border border-outline-variant">
                ${img.source_type === "cloudinary" ? "Cloudinary" : "External URL"}
              </span>
            </div>
            <div class="p-4 space-y-3">
              <div class="flex items-start justify-between gap-2">
                <h3 class="font-title text-sm font-semibold text-pure-black truncate">${escapeHtml(img.title)}</h3>
                <span class="text-xs font-mono text-muted-grey">#${img.display_order}</span>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full bg-light-blue text-royal-blue text-[11px] font-label font-semibold">${escapeHtml(img.category_name)}</span>
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-label font-semibold ${img.is_active ? "bg-emerald-50 text-emerald-700" : "bg-surface-container-low text-muted-grey"}">
                  ${img.is_active ? "Active" : "Inactive"}
                </span>
              </div>
              <div class="flex justify-end gap-2 pt-2 border-t border-outline-variant">
                <button type="button" data-edit-img="${img.id}" class="px-3 py-1.5 rounded-lg border border-outline text-xs font-label font-semibold hover:bg-surface-container-low">Edit</button>
                <button type="button" data-del-img="${img.id}" class="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-label font-semibold hover:bg-red-50">Delete</button>
              </div>
            </div>
          </article>`
          )
          .join("")}
      </div>`;
  } else {
    wrap.innerHTML = `
      <div class="bg-surface border border-outline-variant rounded-2xl overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-surface-container-low text-xs font-label text-muted-grey border-b border-outline-variant">
            <tr>
              <th class="px-5 py-3">Preview</th>
              <th class="px-5 py-3">Title</th>
              <th class="px-5 py-3">Category</th>
              <th class="px-5 py-3">Source</th>
              <th class="px-5 py-3">Order</th>
              <th class="px-5 py-3">Status</th>
              <th class="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-outline-variant">
            ${images
              .map(
                (img) => `
              <tr>
                <td class="px-5 py-3"><img src="${escapeHtml(img.image_url)}" alt="" class="w-16 h-11 rounded-lg object-cover border border-outline-variant"></td>
                <td class="px-5 py-3 font-semibold text-pure-black">${escapeHtml(img.title)}</td>
                <td class="px-5 py-3 text-xs text-muted-grey">${escapeHtml(img.category_name)}</td>
                <td class="px-5 py-3 text-xs">${img.source_type === "cloudinary" ? "Cloudinary" : "External URL"}</td>
                <td class="px-5 py-3 text-xs font-mono">#${img.display_order}</td>
                <td class="px-5 py-3 text-xs">${img.is_active ? "Active" : "Inactive"}</td>
                <td class="px-5 py-3 text-right space-x-2 whitespace-nowrap">
                  <button type="button" data-edit-img="${img.id}" class="px-3 py-1 rounded-lg border border-outline text-xs font-label font-semibold">Edit</button>
                  <button type="button" data-del-img="${img.id}" class="px-3 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-label font-semibold">Delete</button>
                </td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>`;
  }

  wrap.querySelectorAll("[data-edit-img]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const img = images.find((i) => i.id === Number(btn.dataset.editImg));
      if (img) openImageModal(img);
    });
  });

  wrap.querySelectorAll("[data-del-img]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const img = images.find((i) => i.id === Number(btn.dataset.delImg));
      if (!img) return;
      const ok = await confirmDialog({
        title: "Delete Gallery Image?",
        message: `Are you sure you want to delete "${img.title}"?`,
      });
      if (!ok) return;
      try {
        await adminApiFetch(`/gallery/images/${img.id}`, { method: "DELETE" });
        showToast("Gallery image deleted.", "success");
        await loadAll();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}

function openImageModal(img = null) {
  document.getElementById("gal-modal-title").textContent = img ? "Edit Gallery Image" : "Add Gallery Image";
  document.getElementById("gal-img-id").value = img ? String(img.id) : "";
  document.getElementById("gal-img-title").value = img?.title || "";
  document.getElementById("gal-img-desc").value = img?.description || "";
  document.getElementById("gal-img-order").value = img?.display_order || 1;
  document.getElementById("gal-img-active").checked = img ? Boolean(img.is_active) : true;
  document.getElementById("gal-file-input").value = "";
  document.getElementById("gal-file-error").hidden = true;
  document.getElementById("gal-upload-progress-wrap").hidden = true;
  document.getElementById("gal-url-input").value = img?.source_type === "external_url" ? img.image_url : "";

  if (img?.category_id) {
    document.getElementById("gal-img-category").value = String(img.category_id);
  }
  setSourceMode(img?.source_type === "external_url" ? "url" : "upload");

  const previewWrap = document.getElementById("gal-preview-wrap");
  const previewImg = document.getElementById("gal-preview-img");
  if (img?.image_url) {
    previewImg.src = img.image_url;
    previewWrap.hidden = false;
  } else {
    previewWrap.hidden = true;
  }
  document.getElementById("gal-image-modal").hidden = false;
}

async function loadAll() {
  const qs = new URLSearchParams();
  const search = document.getElementById("gal-search").value.trim();
  const catId = document.getElementById("gal-filter-cat").value;
  const status = document.getElementById("gal-filter-status").value;
  const sortBy = document.getElementById("gal-sort").value;
  if (search) qs.set("search", search);
  if (catId) qs.set("category_id", catId);
  if (status) qs.set("status", status);
  if (sortBy) qs.set("sort_by", sortBy);

  const [catRes, imgRes] = await Promise.all([
    adminApiFetch("/gallery/categories"),
    adminApiFetch(`/gallery/images?${qs.toString()}`),
  ]);

  categories = catRes.data || [];
  images = imgRes.data || [];
  const counts = imgRes.meta?.counts || {};

  document.getElementById("gal-stat-total").textContent = String(counts.total ?? 0);
  document.getElementById("gal-stat-active").textContent = String(counts.active ?? 0);
  document.getElementById("gal-stat-inactive").textContent = String(counts.inactive ?? 0);
  document.getElementById("gal-stat-cats").textContent = String(counts.categories ?? 0);

  populateCategorySelects();
  renderCategoriesList();
  renderImages();
}

async function initGalleryPage() {
  const profile = await requireAdminSession("gallery", "Gallery Management");
  if (!profile) return;

  document.getElementById("open-upload-modal-btn").addEventListener("click", () => openImageModal(null));
  document.getElementById("open-gal-cats-btn").addEventListener("click", () => {
    document.getElementById("gal-cats-modal").hidden = false;
  });

  document.querySelectorAll(".close-gal-modal").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.target).hidden = true;
    });
  });

  document.getElementById("mode-upload-btn").addEventListener("click", () => setSourceMode("upload"));
  document.getElementById("mode-url-btn").addEventListener("click", () => setSourceMode("url"));

  document.getElementById("gal-view-grid").addEventListener("click", () => {
    viewMode = "grid";
    document.getElementById("gal-view-grid").className = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-royal-blue text-white text-xs font-label font-semibold";
    document.getElementById("gal-view-list").className = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline text-pure-black text-xs font-label font-semibold";
    renderImages();
  });

  document.getElementById("gal-view-list").addEventListener("click", () => {
    viewMode = "list";
    document.getElementById("gal-view-list").className = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-royal-blue text-white text-xs font-label font-semibold";
    document.getElementById("gal-view-grid").className = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline text-pure-black text-xs font-label font-semibold";
    renderImages();
  });

  // Frontend validation for 1 MB and JPEG/PNG/WebP
  document.getElementById("gal-file-input").addEventListener("change", (e) => {
    const errEl = document.getElementById("gal-file-error");
    errEl.hidden = true;
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME.has(file.type)) {
      errEl.textContent = "Unsupported format. Only JPEG, PNG, and WebP images are allowed.";
      errEl.hidden = false;
      e.target.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      errEl.textContent = "Image exceeds the 1 MB maximum file size.";
      errEl.hidden = false;
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      document.getElementById("gal-preview-img").src = ev.target.result;
      document.getElementById("gal-preview-wrap").hidden = false;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("gal-url-input").addEventListener("input", (e) => {
    const val = e.target.value.trim();
    if (/^https?:\/\/.+/i.test(val)) {
      document.getElementById("gal-preview-img").src = val;
      document.getElementById("gal-preview-wrap").hidden = false;
    }
  });

  document.getElementById("gal-image-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("gal-img-id").value;
    const catId = document.getElementById("gal-img-category").value;
    if (!catId) {
      showToast("Please create/select a gallery category first.", "error");
      return;
    }

    const file = document.getElementById("gal-file-input").files?.[0];
    const urlInput = document.getElementById("gal-url-input").value.trim();

    if (!id && sourceMode === "upload" && !file) {
      showToast("Please choose an image file (max 1 MB) or switch to Image URL.", "error");
      return;
    }
    if (!id && sourceMode === "url" && !urlInput) {
      showToast("Please enter a valid HTTP/HTTPS image URL.", "error");
      return;
    }

    const saveBtn = document.getElementById("gal-save-btn");
    saveBtn.disabled = true;

    try {
      if (file || sourceMode === "upload") {
        const fd = new FormData();
        fd.append("category_id", catId);
        fd.append("title", document.getElementById("gal-img-title").value.trim());
        fd.append("description", document.getElementById("gal-img-desc").value.trim());
        fd.append("display_order", document.getElementById("gal-img-order").value || "1");
        fd.append("is_active", document.getElementById("gal-img-active").checked ? "true" : "false");
        if (file) {
          fd.append("image", file);
          document.getElementById("gal-upload-progress-wrap").hidden = false;
        }
        const endpoint = id ? `/gallery/images/${id}` : "/gallery/images";
        const method = id ? "PUT" : "POST";
        await uploadWithProgress(endpoint, method, fd, (pct) => {
          document.getElementById("gal-upload-pct").textContent = `${pct}%`;
          document.getElementById("gal-upload-bar").style.width = `${pct}%`;
        });
      } else {
        const payload = {
          category_id: Number(catId),
          title: document.getElementById("gal-img-title").value.trim(),
          description: document.getElementById("gal-img-desc").value.trim(),
          display_order: Number(document.getElementById("gal-img-order").value || 1),
          is_active: document.getElementById("gal-img-active").checked,
          image_url: urlInput,
        };
        if (id) {
          await adminApiFetch(`/gallery/images/${id}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await adminApiFetch("/gallery/images", { method: "POST", body: JSON.stringify(payload) });
        }
      }

      showToast(id ? "Gallery image updated." : "Gallery image added.", "success");
      document.getElementById("gal-image-modal").hidden = true;
      await loadAll();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      saveBtn.disabled = false;
      document.getElementById("gal-upload-progress-wrap").hidden = true;
    }
  });

  document.getElementById("gal-cat-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("gal-cat-id").value;
    const payload = {
      name: document.getElementById("gal-cat-name").value.trim(),
      display_order: Number(document.getElementById("gal-cat-order").value || 1),
      is_active: document.getElementById("gal-cat-active").checked,
    };
    try {
      if (id) {
        await adminApiFetch(`/gallery/categories/${id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("Category updated.", "success");
      } else {
        await adminApiFetch("/gallery/categories", { method: "POST", body: JSON.stringify(payload) });
        showToast("Category created.", "success");
      }
      document.getElementById("gal-cat-form").reset();
      document.getElementById("gal-cat-id").value = "";
      document.getElementById("gal-cat-active").checked = true;
      await loadAll();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("gal-cat-reset-btn").addEventListener("click", () => {
    document.getElementById("gal-cat-form").reset();
    document.getElementById("gal-cat-id").value = "";
    document.getElementById("gal-cat-active").checked = true;
  });

  let timer = null;
  document.getElementById("gal-search").addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(loadAll, 300);
  });
  ["gal-filter-cat", "gal-filter-status", "gal-sort"].forEach((id) => {
    document.getElementById(id).addEventListener("change", loadAll);
  });

  loadAll().catch((err) => showToast(err.message, "error"));
}

document.addEventListener("DOMContentLoaded", initGalleryPage);
