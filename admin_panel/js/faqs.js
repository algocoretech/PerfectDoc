import {
  requireAdminSession,
  adminApiFetch,
  escapeHtml,
  formatDate,
  showToast,
  confirmDialog,
} from "./admin-common.js";

const pageType = document.body.dataset.faqPageType || "home";
const navKey = document.body.dataset.navKey || "home-faqs";
const pageTitle = document.body.dataset.pageTitle || "Home Page FAQs";
const isHome = pageType === "home";

let currentPage = 1;
let totalPages = 1;
let currentFaqs = [];

function buildLayout() {
  const main = document.getElementById("faq-admin-main");
  main.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="font-display text-2xl sm:text-3xl font-bold text-pure-black">${escapeHtml(pageTitle)}</h1>
        <p class="text-sm text-muted-grey mt-1">Manage frequently asked questions displayed on the Perfectdoc ${isHome ? "homepage" : "Contact Us page"}.</p>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <button type="button" id="add-faq-btn" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-royal-blue hover:bg-royal-blue-hover text-white text-xs font-label font-semibold">
          <span class="material-symbols-outlined text-[18px]">add</span>
          <span>Add New FAQ</span>
        </button>
        <button type="button" id="preview-faq-btn" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-royal-blue bg-surface hover:bg-light-blue text-royal-blue text-xs font-label font-semibold">
          <span class="material-symbols-outlined text-[18px]">visibility</span>
          <span>Preview FAQ</span>
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div class="bg-surface border border-outline-variant rounded-2xl p-5 flex items-center justify-between">
        <div><p class="text-xs font-label text-muted-grey">Total FAQs</p><p id="faq-stat-total" class="font-display text-2xl font-bold mt-1">0</p><p class="text-xs text-muted-grey">${isHome ? "Homepage entries" : "Contact page entries"}</p></div>
        <div class="w-10 h-10 rounded-xl bg-light-blue text-royal-blue flex items-center justify-center"><span class="material-symbols-outlined">help</span></div>
      </div>
      <div class="bg-surface border border-outline-variant rounded-2xl p-5 flex items-center justify-between">
        <div><p class="text-xs font-label text-muted-grey">Active FAQs</p><p id="faq-stat-active" class="font-display text-2xl font-bold mt-1">0</p><p class="text-xs text-muted-grey">Visible on ${isHome ? "homepage" : "Contact Us"}</p></div>
        <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center"><span class="material-symbols-outlined">check_circle</span></div>
      </div>
      <div class="bg-surface border border-outline-variant rounded-2xl p-5 flex items-center justify-between">
        <div><p class="text-xs font-label text-muted-grey">Inactive FAQs</p><p id="faq-stat-inactive" class="font-display text-2xl font-bold mt-1">0</p><p class="text-xs text-muted-grey">Hidden from public</p></div>
        <div class="w-10 h-10 rounded-xl bg-light-orange text-travel-orange flex items-center justify-center"><span class="material-symbols-outlined">visibility_off</span></div>
      </div>
    </div>

    <div class="bg-surface border border-outline-variant rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
      <div class="md:col-span-6 relative">
        <span class="material-symbols-outlined text-muted-grey text-[18px] absolute left-3 top-1/2 -translate-y-1/2">search</span>
        <input id="faq-search" type="search" placeholder="Search by question..." class="w-full pl-9 pr-3 py-2 rounded-[10px] border-outline text-sm">
      </div>
      <div class="md:col-span-3">
        <select id="faq-status-filter" class="w-full py-2 rounded-[10px] border-outline text-sm">
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>
      <div class="md:col-span-2">
        <select id="faq-sort-dir" class="w-full py-2 rounded-[10px] border-outline text-sm">
          <option value="asc">Order: Ascending</option>
          <option value="desc">Order: Descending</option>
        </select>
      </div>
      <div class="md:col-span-1">
        <button type="button" id="faq-clear-btn" class="w-full py-2 rounded-[10px] border border-outline text-xs font-label font-semibold hover:bg-surface-container-low">Clear</button>
      </div>
    </div>

    <section class="bg-surface border border-outline-variant rounded-2xl overflow-hidden">
      <div class="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
        <h2 class="font-title text-base font-semibold text-pure-black">${isHome ? "Homepage FAQ Records" : "Contact Page FAQ Records"}</h2>
        <span id="faq-count-badge" class="text-xs text-muted-grey">0 FAQs</span>
      </div>
      <div id="faq-table-wrap" class="overflow-x-auto"></div>
      <div class="px-6 py-4 border-t border-outline-variant flex items-center justify-between text-xs text-muted-grey">
        <span id="faq-showing-text"></span>
        <div class="flex items-center gap-2">
          <button type="button" id="faq-prev-btn" class="px-3 py-1.5 rounded-lg border border-outline disabled:opacity-40">Previous</button>
          <span id="faq-page-badge" class="px-3 py-1.5 rounded-lg bg-royal-blue text-white font-semibold">1</span>
          <button type="button" id="faq-next-btn" class="px-3 py-1.5 rounded-lg border border-outline disabled:opacity-40">Next</button>
        </div>
      </div>
    </section>

    <!-- Add/Edit FAQ Modal -->
    <div id="faq-modal" hidden class="fixed inset-0 z-50 pd-modal-backdrop flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div class="bg-surface border border-outline-variant rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
        <div class="flex items-center justify-between border-b border-outline-variant pb-3">
          <h2 id="faq-modal-title" class="font-headline text-xl font-bold">Add FAQ</h2>
          <button type="button" class="close-faq-modal p-1 rounded-lg text-muted-grey hover:bg-surface-container-low" data-target="faq-modal"><span class="material-symbols-outlined">close</span></button>
        </div>
        <form id="faq-form" class="space-y-4">
          <input type="hidden" id="faq-id">
          <div>
            <label for="faq-question" class="block text-xs font-label font-semibold mb-1">Question *</label>
            <input id="faq-question" type="text" required maxlength="500" class="w-full rounded-[10px] border-outline text-sm">
          </div>
          <div>
            <label for="faq-answer" class="block text-xs font-label font-semibold mb-1">Answer *</label>
            <textarea id="faq-answer" rows="4" required maxlength="4000" class="w-full rounded-[10px] border-outline text-sm"></textarea>
          </div>
          <div class="grid grid-cols-2 gap-4 items-center">
            <div>
              <label for="faq-order" class="block text-xs font-label font-semibold mb-1">Display Order *</label>
              <input id="faq-order" type="number" min="1" value="1" required class="w-full rounded-[10px] border-outline text-sm">
            </div>
            <label class="inline-flex items-center gap-2 text-sm pt-5 cursor-pointer">
              <input id="faq-active" type="checkbox" checked class="rounded border-outline text-royal-blue">
              <span>Active</span>
            </label>
          </div>
          <div class="flex justify-end gap-3 pt-2 border-t border-outline-variant">
            <button type="button" class="close-faq-modal px-4 py-2 rounded-[10px] border border-outline text-xs font-label font-semibold" data-target="faq-modal">Cancel</button>
            <button type="submit" class="px-5 py-2 rounded-[10px] bg-royal-blue hover:bg-royal-blue-hover text-white text-xs font-label font-semibold">Save FAQ</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Preview FAQ Modal -->
    <div id="faq-preview-modal" hidden class="fixed inset-0 z-50 pd-modal-backdrop flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div class="bg-surface border border-outline-variant rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-outline-variant pb-3">
          <h2 class="font-headline text-xl font-bold">Public ${isHome ? "Homepage" : "Contact Us"} FAQ Preview</h2>
          <button type="button" class="close-faq-modal p-1 rounded-lg text-muted-grey hover:bg-surface-container-low" data-target="faq-preview-modal"><span class="material-symbols-outlined">close</span></button>
        </div>
        <div id="faq-preview-list" class="space-y-3"></div>
      </div>
    </div>
  `;
}

async function loadFaqs() {
  const wrap = document.getElementById("faq-table-wrap");
  wrap.innerHTML = `<div class="p-6 space-y-3"><div class="h-10 skeleton-box"></div><div class="h-10 skeleton-box"></div></div>`;

  const qs = new URLSearchParams({
    page_type: pageType,
    page: String(currentPage),
    per_page: "10",
    sort_dir: document.getElementById("faq-sort-dir").value || "asc",
  });
  const search = document.getElementById("faq-search").value.trim();
  const status = document.getElementById("faq-status-filter").value;
  if (search) qs.set("search", search);
  if (status) qs.set("status", status);

  try {
    const res = await adminApiFetch(`/faqs?${qs.toString()}`);
    currentFaqs = res.data || [];
    const meta = res.meta || {};
    const counts = meta.counts || {};

    document.getElementById("faq-stat-total").textContent = String(counts.total ?? 0);
    document.getElementById("faq-stat-active").textContent = String(counts.active ?? 0);
    document.getElementById("faq-stat-inactive").textContent = String(counts.inactive ?? 0);
    document.getElementById("faq-count-badge").textContent = `${meta.total ?? 0} FAQs`;

    totalPages = Math.max(1, meta.pages || 1);
    document.getElementById("faq-page-badge").textContent = String(currentPage);
    document.getElementById("faq-prev-btn").disabled = currentPage <= 1;
    document.getElementById("faq-next-btn").disabled = currentPage >= totalPages;
    document.getElementById("faq-showing-text").textContent =
      currentFaqs.length ? `Showing ${currentFaqs.length} of ${meta.total}` : "Showing 0 results";

    if (!currentFaqs.length) {
      wrap.innerHTML = `<div class="p-10 text-center text-sm text-muted-grey">No FAQs found for this filter.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table class="w-full text-left text-sm">
        <thead class="bg-surface-container-low text-xs font-label text-muted-grey border-b border-outline-variant">
          <tr>
            <th class="px-5 py-3">Order</th>
            <th class="px-5 py-3">Question</th>
            <th class="px-5 py-3">Answer Preview</th>
            <th class="px-5 py-3">Status</th>
            <th class="px-5 py-3">Last Updated</th>
            <th class="px-5 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant">
          ${currentFaqs
            .map(
              (f) => `
            <tr class="hover:bg-surface-container-low/50">
              <td class="px-5 py-3.5 font-mono text-xs text-royal-blue">#${f.display_order}</td>
              <td class="px-5 py-3.5 font-semibold text-pure-black max-w-xs">${escapeHtml(f.question)}</td>
              <td class="px-5 py-3.5 text-xs text-muted-grey max-w-sm truncate">${escapeHtml(f.answer)}</td>
              <td class="px-5 py-3.5">
                <button type="button" data-toggle-faq="${f.id}" class="px-2.5 py-0.5 rounded-full text-xs font-label font-semibold ${f.is_active ? "bg-emerald-50 text-emerald-700" : "bg-surface-container-low text-muted-grey"}">
                  ${f.is_active ? "Active" : "Inactive"}
                </button>
              </td>
              <td class="px-5 py-3.5 text-xs text-muted-grey whitespace-nowrap">${formatDate(f.updated_at)}</td>
              <td class="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                <button type="button" data-edit-faq="${f.id}" class="px-3 py-1 rounded-lg border border-outline text-xs font-label font-semibold">Edit</button>
                <button type="button" data-del-faq="${f.id}" class="px-3 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-label font-semibold">Delete</button>
              </td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>`;

    wrap.querySelectorAll("[data-toggle-faq]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const faq = currentFaqs.find((x) => x.id === Number(btn.dataset.toggleFaq));
        if (!faq) return;
        try {
          await adminApiFetch(`/faqs/${faq.id}`, {
            method: "PATCH",
            body: JSON.stringify({ is_active: !faq.is_active }),
          });
          showToast("FAQ status updated.", "success");
          loadFaqs();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    wrap.querySelectorAll("[data-edit-faq]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const faq = currentFaqs.find((x) => x.id === Number(btn.dataset.editFaq));
        if (!faq) return;
        document.getElementById("faq-modal-title").textContent = `Edit ${isHome ? "Home" : "Contact"} Page FAQ`;
        document.getElementById("faq-id").value = String(faq.id);
        document.getElementById("faq-question").value = faq.question;
        document.getElementById("faq-answer").value = faq.answer;
        document.getElementById("faq-order").value = faq.display_order;
        document.getElementById("faq-active").checked = Boolean(faq.is_active);
        document.getElementById("faq-modal").hidden = false;
      });
    });

    wrap.querySelectorAll("[data-del-faq]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const faq = currentFaqs.find((x) => x.id === Number(btn.dataset.delFaq));
        if (!faq) return;
        const ok = await confirmDialog({
          title: "Delete FAQ?",
          message: `Remove "${faq.question}" from ${isHome ? "Home Page" : "Contact Page"} FAQs?`,
        });
        if (!ok) return;
        try {
          await adminApiFetch(`/faqs/${faq.id}`, { method: "DELETE" });
          showToast("FAQ deleted.", "success");
          loadFaqs();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
  } catch (err) {
    wrap.innerHTML = `<div class="p-6 text-sm text-red-700">${escapeHtml(err.message)}</div>`;
  }
}

async function initFaqsPage() {
  const profile = await requireAdminSession(navKey, pageTitle);
  if (!profile) return;

  buildLayout();

  document.getElementById("add-faq-btn").addEventListener("click", () => {
    document.getElementById("faq-modal-title").textContent = `Add ${isHome ? "Home" : "Contact"} Page FAQ`;
    document.getElementById("faq-form").reset();
    document.getElementById("faq-id").value = "";
    document.getElementById("faq-active").checked = true;
    document.getElementById("faq-modal").hidden = false;
  });

  document.getElementById("preview-faq-btn").addEventListener("click", async () => {
    try {
      const res = await adminApiFetch(`/faqs?page_type=${pageType}&status=active&per_page=50`);
      const items = res.data || [];
      const list = document.getElementById("faq-preview-list");
      list.innerHTML = items.length
        ? items
            .map(
              (f) => `
            <details class="border border-outline-variant rounded-xl p-4 bg-surface-container-low" open>
              <summary class="font-title text-sm font-semibold text-pure-black cursor-pointer">${escapeHtml(f.question)}</summary>
              <p class="text-xs text-muted-grey mt-2 leading-relaxed">${escapeHtml(f.answer)}</p>
            </details>`
            )
            .join("")
        : `<p class="text-sm text-muted-grey text-center py-6">No active FAQs to preview.</p>`;
      document.getElementById("faq-preview-modal").hidden = false;
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.querySelectorAll(".close-faq-modal").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.target).hidden = true;
    });
  });

  document.getElementById("faq-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("faq-id").value;
    const payload = {
      page_type: pageType,
      question: document.getElementById("faq-question").value.trim(),
      answer: document.getElementById("faq-answer").value.trim(),
      display_order: Number(document.getElementById("faq-order").value || 1),
      is_active: document.getElementById("faq-active").checked,
    };

    try {
      if (id) {
        await adminApiFetch(`/faqs/${id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("FAQ updated.", "success");
      } else {
        await adminApiFetch("/faqs", { method: "POST", body: JSON.stringify(payload) });
        showToast("FAQ created.", "success");
      }
      document.getElementById("faq-modal").hidden = true;
      loadFaqs();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  let timer = null;
  document.getElementById("faq-search").addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      currentPage = 1;
      loadFaqs();
    }, 300);
  });
  ["faq-status-filter", "faq-sort-dir"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => {
      currentPage = 1;
      loadFaqs();
    });
  });
  document.getElementById("faq-clear-btn").addEventListener("click", () => {
    document.getElementById("faq-search").value = "";
    document.getElementById("faq-status-filter").value = "";
    document.getElementById("faq-sort-dir").value = "asc";
    currentPage = 1;
    loadFaqs();
  });
  document.getElementById("faq-prev-btn").addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage -= 1;
      loadFaqs();
    }
  });
  document.getElementById("faq-next-btn").addEventListener("click", () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      loadFaqs();
    }
  });

  loadFaqs();
}

document.addEventListener("DOMContentLoaded", initFaqsPage);
