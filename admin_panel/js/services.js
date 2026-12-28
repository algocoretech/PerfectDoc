import {
  requireAdminSession,
  adminApiFetch,
  escapeHtml,
  showToast,
  confirmDialog,
} from "./admin-common.js";

let allCategories = [];
let allServices = [];
let activeDivision = new URLSearchParams(window.location.search).get("division") || "all";
let searchQuery = "";

function updateDivisionTabsUI() {
  document.querySelectorAll(".div-tab").forEach((btn) => {
    const active = btn.dataset.division === activeDivision;
    btn.className = active
      ? "div-tab px-4 py-2 rounded-full text-xs font-label font-semibold bg-royal-blue text-white"
      : "div-tab px-4 py-2 rounded-full text-xs font-label font-semibold border border-outline text-pure-black hover:bg-surface-container-low";
  });
}

function divisionBadge(div) {
  return div === "document"
    ? `<span class="px-2.5 py-0.5 rounded-full bg-light-blue text-royal-blue text-xs font-label font-semibold">Document Services</span>`
    : `<span class="px-2.5 py-0.5 rounded-full bg-light-orange text-on-light-orange text-xs font-label font-semibold">Travel Services</span>`;
}

function statusBadge(active) {
  return active
    ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-label font-semibold">Active</span>`
    : `<span class="px-2.5 py-0.5 rounded-full bg-surface-container-low text-muted-grey text-xs font-label font-semibold">Inactive</span>`;
}

function filteredCategories() {
  return allCategories.filter((c) => {
    if (activeDivision !== "all" && c.division !== activeDivision) return false;
    if (searchQuery && !c.name.toLowerCase().includes(searchQuery) && !(c.description || "").toLowerCase().includes(searchQuery)) {
      return false;
    }
    return true;
  });
}

function filteredServices() {
  return allServices.filter((s) => {
    if (activeDivision !== "all" && s.division !== activeDivision) return false;
    if (
      searchQuery &&
      !s.name.toLowerCase().includes(searchQuery) &&
      !(s.category_name || "").toLowerCase().includes(searchQuery) &&
      !(s.short_description || "").toLowerCase().includes(searchQuery)
    ) {
      return false;
    }
    return true;
  });
}

function renderTables() {
  const cats = filteredCategories();
  const svcs = filteredServices();

  document.getElementById("categories-count-badge").textContent = `${cats.length} Categories`;
  document.getElementById("services-count-badge").textContent = `${svcs.length} Services`;

  const catWrap = document.getElementById("categories-table-wrap");
  if (cats.length === 0) {
    catWrap.innerHTML = `<div class="p-8 text-center text-sm text-muted-grey">No service categories match your filter.</div>`;
  } else {
    catWrap.innerHTML = `
      <table class="w-full text-left text-sm">
        <thead class="bg-surface-container-low text-xs font-label text-muted-grey border-b border-outline-variant">
          <tr>
            <th class="px-5 py-3">Category Name</th>
            <th class="px-5 py-3">Service Division</th>
            <th class="px-5 py-3">Services</th>
            <th class="px-5 py-3">Order</th>
            <th class="px-5 py-3">Status</th>
            <th class="px-5 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant">
          ${cats
            .map(
              (c) => `
            <tr class="hover:bg-surface-container-low/50">
              <td class="px-5 py-3.5 font-semibold text-pure-black">${escapeHtml(c.name)}</td>
              <td class="px-5 py-3.5">${divisionBadge(c.division)}</td>
              <td class="px-5 py-3.5 text-muted-grey">${c.service_count}</td>
              <td class="px-5 py-3.5 text-muted-grey">${c.display_order}</td>
              <td class="px-5 py-3.5">
                <button type="button" data-toggle-cat="${c.id}" class="hover:opacity-80" title="Click to toggle status">${statusBadge(c.is_active)}</button>
              </td>
              <td class="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                <button type="button" data-edit-cat="${c.id}" class="px-3 py-1.5 rounded-lg border border-outline text-xs font-label font-semibold hover:bg-surface-container-low">Edit</button>
                <button type="button" data-del-cat="${c.id}" class="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-label font-semibold hover:bg-red-50">Delete</button>
              </td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>`;
  }

  const svcWrap = document.getElementById("services-table-wrap");
  if (svcs.length === 0) {
    svcWrap.innerHTML = `<div class="p-8 text-center text-sm text-muted-grey">No individual services match your filter.</div>`;
  } else {
    svcWrap.innerHTML = `
      <table class="w-full text-left text-sm">
        <thead class="bg-surface-container-low text-xs font-label text-muted-grey border-b border-outline-variant">
          <tr>
            <th class="px-5 py-3">Service Name</th>
            <th class="px-5 py-3">Category</th>
            <th class="px-5 py-3">Division</th>
            <th class="px-5 py-3">Order</th>
            <th class="px-5 py-3">Status</th>
            <th class="px-5 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant">
          ${svcs
            .map(
              (s) => `
            <tr class="hover:bg-surface-container-low/50">
              <td class="px-5 py-3.5 font-semibold text-pure-black">
                ${escapeHtml(s.name)}
                ${s.is_featured ? `<span class="ml-1.5 px-2 py-0.5 rounded bg-light-orange text-travel-orange-dark text-[10px] font-label">Featured</span>` : ""}
              </td>
              <td class="px-5 py-3.5 text-muted-grey">${escapeHtml(s.category_name)}</td>
              <td class="px-5 py-3.5">${divisionBadge(s.division)}</td>
              <td class="px-5 py-3.5 text-muted-grey">${s.display_order}</td>
              <td class="px-5 py-3.5">
                <button type="button" data-toggle-svc="${s.id}" class="hover:opacity-80" title="Click to toggle status">${statusBadge(s.is_active)}</button>
              </td>
              <td class="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                <button type="button" data-edit-svc="${s.id}" class="px-3 py-1.5 rounded-lg border border-outline text-xs font-label font-semibold hover:bg-surface-container-low">Edit</button>
                <button type="button" data-del-svc="${s.id}" class="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-label font-semibold hover:bg-red-50">Delete</button>
              </td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>`;
  }

  bindTableActions();
}

function populateServiceCategorySelect(division, selectedId = null) {
  const select = document.getElementById("svc-category");
  const filtered = allCategories.filter((c) => c.division === division);
  select.innerHTML = filtered.length
    ? filtered.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("")
    : `<option value="">No categories in this division</option>`;
  if (selectedId && filtered.some((c) => String(c.id) === String(selectedId))) {
    select.value = String(selectedId);
  }
}

function openCategoryModal(cat = null) {
  document.getElementById("cat-modal-title").textContent = cat ? "Edit Category" : "Add Category";
  document.getElementById("cat-id").value = cat ? String(cat.id) : "";
  document.getElementById("cat-name").value = cat?.name || "";
  document.getElementById("cat-division").value = cat?.division || (activeDivision !== "all" ? activeDivision : "document");
  document.getElementById("cat-order").value = cat?.display_order || 1;
  document.getElementById("cat-icon").value = cat?.icon || "folder";
  document.getElementById("cat-image-url").value = cat?.image_url || "";
  document.getElementById("cat-description").value = cat?.description || "";
  document.getElementById("cat-active").checked = cat ? Boolean(cat.is_active) : true;
  document.getElementById("category-modal").hidden = false;
}

function openServiceModal(svc = null) {
  const div = svc?.division || (activeDivision !== "all" ? activeDivision : "document");
  document.getElementById("svc-modal-title").textContent = svc ? "Edit Service" : "Add Service";
  document.getElementById("svc-id").value = svc ? String(svc.id) : "";
  document.getElementById("svc-name").value = svc?.name || "";
  document.getElementById("svc-division").value = div;
  populateServiceCategorySelect(div, svc?.category_id);
  document.getElementById("svc-order").value = svc?.display_order || 1;
  document.getElementById("svc-icon").value = svc?.icon || "task_alt";
  document.getElementById("svc-image-url").value = svc?.image_url || "";
  document.getElementById("svc-short-desc").value = svc?.short_description || "";
  document.getElementById("svc-detailed-desc").value = svc?.detailed_description || "";
  document.getElementById("svc-active").checked = svc ? Boolean(svc.is_active) : true;
  document.getElementById("svc-featured").checked = svc ? Boolean(svc.is_featured) : false;
  document.getElementById("service-modal").hidden = false;
}

function bindTableActions() {
  document.querySelectorAll("[data-edit-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = allCategories.find((c) => c.id === Number(btn.dataset.editCat));
      if (cat) openCategoryModal(cat);
    });
  });

  document.querySelectorAll("[data-toggle-cat]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const cat = allCategories.find((c) => c.id === Number(btn.dataset.toggleCat));
      if (!cat) return;
      try {
        await adminApiFetch(`/categories/${cat.id}`, {
          method: "PATCH",
          body: JSON.stringify({ is_active: !cat.is_active }),
        });
        showToast("Category status updated.", "success");
        await loadData();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  document.querySelectorAll("[data-del-cat]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const cat = allCategories.find((c) => c.id === Number(btn.dataset.delCat));
      if (!cat) return;
      const ok = await confirmDialog({
        title: "Delete Category?",
        message: `Are you sure you want to delete "${cat.name}"? Any individual services inside this category will also be deleted.`,
      });
      if (!ok) return;
      try {
        await adminApiFetch(`/categories/${cat.id}`, { method: "DELETE" });
        showToast("Category deleted.", "success");
        await loadData();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  document.querySelectorAll("[data-edit-svc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const svc = allServices.find((s) => s.id === Number(btn.dataset.editSvc));
      if (svc) openServiceModal(svc);
    });
  });

  document.querySelectorAll("[data-toggle-svc]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const svc = allServices.find((s) => s.id === Number(btn.dataset.toggleSvc));
      if (!svc) return;
      try {
        await adminApiFetch(`/services/${svc.id}`, {
          method: "PATCH",
          body: JSON.stringify({ is_active: !svc.is_active }),
        });
        showToast("Service status updated.", "success");
        await loadData();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  document.querySelectorAll("[data-del-svc]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const svc = allServices.find((s) => s.id === Number(btn.dataset.delSvc));
      if (!svc) return;
      const ok = await confirmDialog({
        title: "Delete Service?",
        message: `Are you sure you want to delete "${svc.name}"?`,
      });
      if (!ok) return;
      try {
        await adminApiFetch(`/services/${svc.id}`, { method: "DELETE" });
        showToast("Service deleted.", "success");
        await loadData();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}

async function loadData() {
  const [catRes, svcRes] = await Promise.all([
    adminApiFetch("/categories"),
    adminApiFetch("/services"),
  ]);
  allCategories = catRes.data || [];
  allServices = svcRes.data || [];
  renderTables();
}

async function initServicesPage() {
  const profile = await requireAdminSession("services", "Services & Categories");
  if (!profile) return;

  updateDivisionTabsUI();

  document.querySelectorAll(".div-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeDivision = btn.dataset.division;
      updateDivisionTabsUI();
      renderTables();
    });
  });

  document.getElementById("services-search-input")?.addEventListener("input", (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    renderTables();
  });

  document.getElementById("add-category-btn")?.addEventListener("click", () => openCategoryModal(null));
  document.getElementById("add-service-btn")?.addEventListener("click", () => openServiceModal(null));
  document.getElementById("svc-division")?.addEventListener("change", (e) => {
    populateServiceCategorySelect(e.target.value);
  });

  document.querySelectorAll(".close-modal-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.target).hidden = true;
    });
  });

  document.getElementById("category-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("cat-id").value;
    const payload = {
      name: document.getElementById("cat-name").value.trim(),
      division: document.getElementById("cat-division").value,
      display_order: Number(document.getElementById("cat-order").value || 1),
      icon: document.getElementById("cat-icon").value.trim(),
      image_url: document.getElementById("cat-image-url").value.trim(),
      description: document.getElementById("cat-description").value.trim(),
      is_active: document.getElementById("cat-active").checked,
    };

    try {
      if (id) {
        await adminApiFetch(`/categories/${id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("Category updated.", "success");
      } else {
        await adminApiFetch("/categories", { method: "POST", body: JSON.stringify(payload) });
        showToast("Category created.", "success");
      }
      document.getElementById("category-modal").hidden = true;
      await loadData();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("service-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("svc-id").value;
    const catId = document.getElementById("svc-category").value;
    if (!catId) {
      showToast("Please create/select a category first.", "error");
      return;
    }

    const payload = {
      name: document.getElementById("svc-name").value.trim(),
      category_id: Number(catId),
      display_order: Number(document.getElementById("svc-order").value || 1),
      icon: document.getElementById("svc-icon").value.trim(),
      image_url: document.getElementById("svc-image-url").value.trim(),
      short_description: document.getElementById("svc-short-desc").value.trim(),
      detailed_description: document.getElementById("svc-detailed-desc").value.trim(),
      is_active: document.getElementById("svc-active").checked,
      is_featured: document.getElementById("svc-featured").checked,
    };

    try {
      if (id) {
        await adminApiFetch(`/services/${id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("Service updated.", "success");
      } else {
        await adminApiFetch("/services", { method: "POST", body: JSON.stringify(payload) });
        showToast("Service created.", "success");
      }
      document.getElementById("service-modal").hidden = true;
      await loadData();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  await loadData().catch((err) => showToast(err.message, "error"));
}

document.addEventListener("DOMContentLoaded", initServicesPage);
