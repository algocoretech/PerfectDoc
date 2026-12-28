import {
  requireAdminSession,
  adminApiFetch,
  escapeHtml,
  formatDate,
  formatDateTime,
  showToast,
} from "./admin-common.js";

const STATUS_BADGE = {
  new: "bg-light-orange text-travel-orange-dark",
  in_progress: "bg-light-blue text-royal-blue",
  resolved: "bg-emerald-50 text-emerald-700",
  closed: "bg-surface-container-low text-muted-grey",
};

let currentPage = 1;
let totalPages = 1;
let activeInquiryId = null;
let searchDebounce = null;

async function loadCategoriesFilter() {
  try {
    const res = await adminApiFetch("/categories");
    const select = document.getElementById("inq-filter-category");
    (res.data || []).forEach((c) => {
      const opt = document.createElement("option");
      opt.value = String(c.id);
      opt.textContent = `${c.name} (${c.division === "document" ? "Doc" : "Travel"})`;
      select.appendChild(opt);
    });
  } catch (_) {}
}

async function loadInquiries() {
  const wrap = document.getElementById("inq-table-wrap");
  wrap.innerHTML = `<div class="p-6 space-y-3"><div class="h-10 skeleton-box"></div><div class="h-10 skeleton-box"></div><div class="h-10 skeleton-box"></div></div>`;

  const qs = new URLSearchParams({
    page: String(currentPage),
    per_page: document.getElementById("inq-per-page").value || "10",
  });
  const search = document.getElementById("inq-search").value.trim();
  const division = document.getElementById("inq-filter-division").value;
  const categoryId = document.getElementById("inq-filter-category").value;
  const status = document.getElementById("inq-filter-status").value;
  const startDate = document.getElementById("inq-start-date").value;
  const endDate = document.getElementById("inq-end-date").value;

  if (search) qs.set("search", search);
  if (division) qs.set("division", division);
  if (categoryId) qs.set("category_id", categoryId);
  if (status) qs.set("status", status);
  if (startDate) qs.set("start_date", startDate);
  if (endDate) qs.set("end_date", endDate);

  try {
    const res = await adminApiFetch(`/inquiries?${qs.toString()}`);
    const items = res.data || [];
    const meta = res.meta || {};
    const counts = meta.counts || {};

    document.getElementById("inq-stat-total").textContent = String(counts.total ?? 0);
    document.getElementById("inq-stat-new").textContent = String(counts.new ?? 0);
    document.getElementById("inq-stat-progress").textContent = String(counts.in_progress ?? 0);
    document.getElementById("inq-stat-resolved").textContent = String(counts.resolved ?? 0);

    totalPages = Math.max(1, meta.pages || 1);
    document.getElementById("inq-records-count").textContent = `${meta.total ?? 0} Records`;
    document.getElementById("inq-page-badge").textContent = String(currentPage);
    document.getElementById("inq-prev-btn").disabled = currentPage <= 1;
    document.getElementById("inq-next-btn").disabled = currentPage >= totalPages;
    document.getElementById("inq-showing-text").textContent =
      items.length > 0 ? `Showing ${items.length} of ${meta.total}` : "Showing 0 results";

    if (items.length === 0) {
      wrap.innerHTML = `
        <div class="py-12 px-6 text-center space-y-2">
          <span class="material-symbols-outlined text-4xl text-muted-grey">inbox</span>
          <h3 class="font-title text-base font-semibold">No Inquiries Found</h3>
          <p class="text-xs text-muted-grey">No customer inquiries match the current search or filter criteria.</p>
        </div>`;
      return;
    }

    wrap.innerHTML = `
      <table class="w-full text-left text-sm">
        <thead class="bg-surface-container-low text-xs font-label text-muted-grey border-b border-outline-variant">
          <tr>
            <th class="px-5 py-3">Inquiry ID</th>
            <th class="px-5 py-3">Customer Name</th>
            <th class="px-5 py-3">Mobile</th>
            <th class="px-5 py-3">Email</th>
            <th class="px-5 py-3">Division</th>
            <th class="px-5 py-3">Category</th>
            <th class="px-5 py-3">Date</th>
            <th class="px-5 py-3">Status</th>
            <th class="px-5 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant">
          ${items
            .map(
              (inq) => `
            <tr class="hover:bg-surface-container-low/50">
              <td class="px-5 py-3.5 font-mono text-xs text-royal-blue whitespace-nowrap">${escapeHtml(inq.reference_id)}</td>
              <td class="px-5 py-3.5 font-semibold text-pure-black">${escapeHtml(inq.full_name)}</td>
              <td class="px-5 py-3.5 text-xs text-muted-grey whitespace-nowrap">${escapeHtml(inq.mobile_number)}</td>
              <td class="px-5 py-3.5 text-xs text-muted-grey">${escapeHtml(inq.email || "—")}</td>
              <td class="px-5 py-3.5 text-xs">
                <span class="px-2.5 py-0.5 rounded-full font-label font-semibold ${inq.division === "document" ? "bg-light-blue text-royal-blue" : "bg-light-orange text-on-light-orange"}">
                  ${inq.division === "document" ? "Document" : "Travel"}
                </span>
              </td>
              <td class="px-5 py-3.5 text-xs text-muted-grey">${escapeHtml(inq.category_name)}</td>
              <td class="px-5 py-3.5 text-xs text-muted-grey whitespace-nowrap">${formatDate(inq.created_at)}</td>
              <td class="px-5 py-3.5 text-xs whitespace-nowrap">
                <span class="px-2.5 py-0.5 rounded-full font-label font-semibold ${STATUS_BADGE[inq.status] || STATUS_BADGE.new}">
                  ${escapeHtml(inq.status.replace("_", " "))}
                </span>
              </td>
              <td class="px-5 py-3.5 text-right whitespace-nowrap">
                <button type="button" data-open-inq="${inq.id}" class="px-3 py-1.5 rounded-lg border border-outline text-xs font-label font-semibold hover:bg-light-blue hover:text-royal-blue">View Details</button>
              </td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>`;

    wrap.querySelectorAll("[data-open-inq]").forEach((btn) => {
      btn.addEventListener("click", () => openInquiryDetail(Number(btn.dataset.openInq)));
    });
  } catch (err) {
    wrap.innerHTML = `<div class="p-6 text-sm text-red-700">${escapeHtml(err.message)}</div>`;
  }
}

async function openInquiryDetail(id) {
  try {
    const res = await adminApiFetch(`/inquiries/${id}`);
    const inq = res.data;
    activeInquiryId = inq.id;

    document.getElementById("inq-detail-ref").textContent = inq.reference_id;
    document.getElementById("inq-detail-status").value = inq.status;
    document.getElementById("inq-call-link").href = `tel:${inq.mobile_number}`;
    const emailLink = document.getElementById("inq-email-link");
    if (inq.email) {
      emailLink.href = `mailto:${inq.email}?subject=${encodeURIComponent(`Re: ${inq.subject || inq.reference_id}`)}`;
      emailLink.hidden = false;
    } else {
      emailLink.hidden = true;
    }

    const emailLogsHtml = (inq.email_logs || [])
      .map(
        (log) =>
          `<div class="text-xs text-muted-grey">Alert email to ${escapeHtml(log.recipient_email)}: <strong>${escapeHtml(log.status)}</strong> (${formatDateTime(log.created_at)})</div>`
      )
      .join("");

    document.getElementById("inq-detail-body").innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-container-low p-4 rounded-xl border border-outline-variant">
        <div><span class="text-xs text-muted-grey block">Customer Name</span><strong class="text-pure-black">${escapeHtml(inq.full_name)}</strong></div>
        <div><span class="text-xs text-muted-grey block">Mobile Number</span><strong class="text-pure-black">${escapeHtml(inq.mobile_number)}</strong></div>
        <div><span class="text-xs text-muted-grey block">Email Address</span><strong class="text-pure-black">${escapeHtml(inq.email || "Not provided")}</strong></div>
        <div><span class="text-xs text-muted-grey block">Submitted On</span><strong class="text-pure-black">${formatDateTime(inq.created_at)}</strong></div>
        <div><span class="text-xs text-muted-grey block">Division</span><strong class="text-pure-black">${inq.division === "document" ? "Document Services" : "Travel Services"}</strong></div>
        <div><span class="text-xs text-muted-grey block">Category / Service</span><strong class="text-pure-black">${escapeHtml(inq.category_name)}${inq.service_name ? ` — ${escapeHtml(inq.service_name)}` : ""}</strong></div>
      </div>
      <div>
        <span class="text-xs text-muted-grey block mb-1">Subject</span>
        <p class="font-semibold text-pure-black">${escapeHtml(inq.subject || "Service Inquiry")}</p>
      </div>
      <div>
        <span class="text-xs text-muted-grey block mb-1">Customer Message</span>
        <div class="p-4 rounded-xl bg-surface-container-low border border-outline-variant whitespace-pre-wrap leading-relaxed">${escapeHtml(inq.message)}</div>
      </div>
      <div>
        <span class="text-xs text-muted-grey block mb-1">Customer Declarations</span>
        <div class="flex flex-wrap gap-2 text-xs">
          <span class="px-2.5 py-1 rounded-full ${inq.consent_data ? "bg-emerald-50 text-emerald-700" : "bg-surface-container-low text-muted-grey"}">Data Accuracy: ${inq.consent_data ? "Accepted" : "—"}</span>
          <span class="px-2.5 py-1 rounded-full ${inq.consent_age ? "bg-emerald-50 text-emerald-700" : "bg-surface-container-low text-muted-grey"}">18+ Age: ${inq.consent_age ? "Confirmed" : "—"}</span>
          <span class="px-2.5 py-1 rounded-full ${inq.consent_privacy ? "bg-emerald-50 text-emerald-700" : "bg-surface-container-low text-muted-grey"}">Privacy Policy: ${inq.consent_privacy ? "Agreed" : "—"}</span>
        </div>
      </div>
      ${emailLogsHtml ? `<div class="space-y-1">${emailLogsHtml}</div>` : ""}
    `;

    document.getElementById("inquiry-detail-modal").hidden = false;
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function initInquiriesPage() {
  const profile = await requireAdminSession("inquiries", "Inquiry Management");
  if (!profile) return;

  await loadCategoriesFilter();

  document.getElementById("inq-search").addEventListener("input", () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      currentPage = 1;
      loadInquiries();
    }, 300);
  });

  ["inq-filter-division", "inq-filter-category", "inq-filter-status", "inq-start-date", "inq-end-date", "inq-per-page"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => {
      currentPage = 1;
      loadInquiries();
    });
  });

  document.getElementById("inq-clear-filters").addEventListener("click", () => {
    document.getElementById("inq-search").value = "";
    document.getElementById("inq-filter-division").value = "";
    document.getElementById("inq-filter-category").value = "";
    document.getElementById("inq-filter-status").value = "";
    document.getElementById("inq-start-date").value = "";
    document.getElementById("inq-end-date").value = "";
    currentPage = 1;
    loadInquiries();
  });

  document.getElementById("inq-prev-btn").addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage -= 1;
      loadInquiries();
    }
  });
  document.getElementById("inq-next-btn").addEventListener("click", () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      loadInquiries();
    }
  });

  document.getElementById("inq-detail-close").addEventListener("click", () => {
    document.getElementById("inquiry-detail-modal").hidden = true;
  });

  document.getElementById("inq-save-status-btn").addEventListener("click", async () => {
    if (!activeInquiryId) return;
    const status = document.getElementById("inq-detail-status").value;
    try {
      await adminApiFetch(`/inquiries/${activeInquiryId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      showToast("Inquiry status updated.", "success");
      document.getElementById("inquiry-detail-modal").hidden = true;
      await loadInquiries();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  loadInquiries();
}

document.addEventListener("DOMContentLoaded", initInquiriesPage);
