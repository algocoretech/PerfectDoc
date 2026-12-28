import {
  requireAdminSession,
  adminApiFetch,
  escapeHtml,
  showToast,
  confirmDialog,
} from "./admin-common.js";

const PLATFORM_LABELS = {
  facebook: "Facebook",
  instagram: "Instagram",
  youtube: "YouTube",
  whatsapp: "WhatsApp",
  linkedin: "LinkedIn",
  x: "X",
  telegram: "Telegram",
  other: "Other",
};

let allLinks = [];

function renderFooterPreview(items) {
  const active = items.filter((i) => i.is_active);
  const el = document.getElementById("soc-footer-preview");
  if (!active.length) {
    el.innerHTML = `<span class="text-xs text-white/60">No active social media links configured.</span>`;
    return;
  }
  el.innerHTML = active
    .map(
      (item) => `
    <a href="${escapeHtml(item.profile_url)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-label text-white">
      ${escapeHtml(item.label || PLATFORM_LABELS[item.platform] || item.platform)}
    </a>`
    )
    .join("");
}

async function loadSocialLinks() {
  const qs = new URLSearchParams({
    sort_dir: document.getElementById("soc-sort-dir").value || "asc",
  });
  const search = document.getElementById("soc-search").value.trim();
  const status = document.getElementById("soc-status-filter").value;
  if (search) qs.set("search", search);
  if (status) qs.set("status", status);

  const res = await adminApiFetch(`/social-links?${qs.toString()}`);
  allLinks = res.data || [];
  const counts = res.meta?.counts || {};

  document.getElementById("soc-stat-total").textContent = String(counts.total ?? 0);
  document.getElementById("soc-stat-active").textContent = String(counts.active ?? 0);
  document.getElementById("soc-stat-inactive").textContent = String(counts.inactive ?? 0);
  document.getElementById("soc-count-badge").textContent = `${allLinks.length} Links`;

  renderFooterPreview(allLinks);

  const wrap = document.getElementById("soc-table-wrap");
  if (!allLinks.length) {
    wrap.innerHTML = `<div class="p-10 text-center text-sm text-muted-grey">No social media accounts added yet.</div>`;
    return;
  }

  wrap.innerHTML = `
    <table class="w-full text-left text-sm">
      <thead class="bg-surface-container-low text-xs font-label text-muted-grey border-b border-outline-variant">
        <tr>
          <th class="px-5 py-3">Platform</th>
          <th class="px-5 py-3">Profile URL</th>
          <th class="px-5 py-3">Status</th>
          <th class="px-5 py-3">Order</th>
          <th class="px-5 py-3 text-right">Actions</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-outline-variant">
        ${allLinks
          .map(
            (item) => `
          <tr class="hover:bg-surface-container-low/50">
            <td class="px-5 py-3.5 font-semibold text-pure-black">${escapeHtml(item.label || PLATFORM_LABELS[item.platform] || item.platform)}</td>
            <td class="px-5 py-3.5 text-xs font-mono text-muted-grey max-w-sm truncate">
              <span>${escapeHtml(item.profile_url)}</span>
              <button type="button" data-copy-url="${escapeHtml(item.profile_url)}" class="ml-2 text-royal-blue hover:underline" title="Copy URL">Copy</button>
            </td>
            <td class="px-5 py-3.5">
              <span class="px-2.5 py-0.5 rounded-full text-xs font-label font-semibold ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-surface-container-low text-muted-grey"}">
                ${item.is_active ? "Active" : "Inactive"}
              </span>
            </td>
            <td class="px-5 py-3.5 font-mono text-xs text-royal-blue">#${item.display_order}</td>
            <td class="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
              <button type="button" data-edit-soc="${item.id}" class="px-3 py-1 rounded-lg border border-outline text-xs font-label font-semibold">Edit</button>
              <button type="button" data-toggle-soc="${item.id}" class="px-3 py-1 rounded-lg border border-outline text-xs font-label font-semibold">${item.is_active ? "Deactivate" : "Activate"}</button>
              <button type="button" data-del-soc="${item.id}" class="px-3 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-label font-semibold">Delete</button>
            </td>
          </tr>`
          )
          .join("")}
      </tbody>
    </table>`;

  wrap.querySelectorAll("[data-copy-url]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copyUrl);
        showToast("URL copied to clipboard.", "success");
      } catch (_) {}
    });
  });

  wrap.querySelectorAll("[data-edit-soc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = allLinks.find((x) => x.id === Number(btn.dataset.editSoc));
      if (!item) return;
      document.getElementById("soc-modal-title").textContent = "Edit Social Media Link";
      document.getElementById("soc-id").value = String(item.id);
      document.getElementById("soc-platform").value = item.platform;
      document.getElementById("soc-label").value = item.label || "";
      document.getElementById("soc-url").value = item.profile_url;
      document.getElementById("soc-order").value = item.display_order;
      document.getElementById("soc-active").checked = Boolean(item.is_active);
      document.getElementById("social-modal").hidden = false;
    });
  });

  wrap.querySelectorAll("[data-toggle-soc]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const item = allLinks.find((x) => x.id === Number(btn.dataset.toggleSoc));
      if (!item) return;
      try {
        await adminApiFetch(`/social-links/${item.id}`, {
          method: "PATCH",
          body: JSON.stringify({ is_active: !item.is_active }),
        });
        showToast("Social media link status updated.", "success");
        loadSocialLinks();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  wrap.querySelectorAll("[data-del-soc]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const item = allLinks.find((x) => x.id === Number(btn.dataset.delSoc));
      if (!item) return;
      const ok = await confirmDialog({
        title: "Delete Social Media Link?",
        message: `Remove ${item.label || item.platform} from the website footer?`,
      });
      if (!ok) return;
      try {
        await adminApiFetch(`/social-links/${item.id}`, { method: "DELETE" });
        showToast("Social media link deleted.", "success");
        loadSocialLinks();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}

async function initSocialPage() {
  const profile = await requireAdminSession("social-media", "Social Media Management");
  if (!profile) return;

  document.getElementById("add-social-btn").addEventListener("click", () => {
    document.getElementById("soc-modal-title").textContent = "Add Social Media Link";
    document.getElementById("social-form").reset();
    document.getElementById("soc-id").value = "";
    document.getElementById("soc-active").checked = true;
    document.getElementById("social-modal").hidden = false;
  });

  const closeModal = () => {
    document.getElementById("social-modal").hidden = true;
  };
  document.getElementById("soc-modal-close").addEventListener("click", closeModal);
  document.getElementById("soc-modal-cancel").addEventListener("click", closeModal);

  document.getElementById("social-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("soc-id").value;
    const payload = {
      platform: document.getElementById("soc-platform").value,
      label: document.getElementById("soc-label").value.trim(),
      profile_url: document.getElementById("soc-url").value.trim(),
      display_order: Number(document.getElementById("soc-order").value || 1),
      is_active: document.getElementById("soc-active").checked,
    };

    try {
      if (id) {
        await adminApiFetch(`/social-links/${id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("Social media link updated.", "success");
      } else {
        await adminApiFetch("/social-links", { method: "POST", body: JSON.stringify(payload) });
        showToast("Social media link added.", "success");
      }
      closeModal();
      loadSocialLinks();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  let timer = null;
  document.getElementById("soc-search").addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(loadSocialLinks, 300);
  });
  ["soc-status-filter", "soc-sort-dir"].forEach((id) => {
    document.getElementById(id).addEventListener("change", loadSocialLinks);
  });
  document.getElementById("soc-clear-btn").addEventListener("click", () => {
    document.getElementById("soc-search").value = "";
    document.getElementById("soc-status-filter").value = "";
    document.getElementById("soc-sort-dir").value = "asc";
    loadSocialLinks();
  });

  loadSocialLinks().catch((err) => showToast(err.message, "error"));
}

document.addEventListener("DOMContentLoaded", initSocialPage);
