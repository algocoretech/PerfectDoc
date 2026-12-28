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

function renderStatsSkeleton() {
  const el = document.getElementById("dashboard-stats-grid");
  if (!el) return;
  el.innerHTML = Array.from({ length: 6 })
    .map(
      () => `
    <div class="bg-surface border border-outline-variant rounded-2xl p-5 space-y-3">
      <div class="h-4 w-24 skeleton-box"></div>
      <div class="h-8 w-16 skeleton-box"></div>
      <div class="h-3 w-32 skeleton-box"></div>
    </div>`
    )
    .join("");
}

function renderStats(stats) {
  const el = document.getElementById("dashboard-stats-grid");
  if (!el) return;
  const cards = [
    {
      label: "Total Inquiries",
      value: stats.total_inquiries ?? 0,
      sub: `${stats.in_progress_inquiries ?? 0} in progress · ${stats.resolved_inquiries ?? 0} resolved`,
      icon: "inbox",
      iconCls: "bg-light-blue text-royal-blue",
    },
    {
      label: "New Inquiries",
      value: stats.new_inquiries ?? 0,
      sub: "Awaiting review",
      icon: "mark_email_unread",
      iconCls: "bg-light-orange text-travel-orange",
    },
    {
      label: "Document Services",
      value: stats.document_services ?? 0,
      sub: `${stats.document_categories ?? 0} categories configured`,
      icon: "description",
      iconCls: "bg-light-blue text-royal-blue",
    },
    {
      label: "Travel Services",
      value: stats.travel_services ?? 0,
      sub: `${stats.travel_categories ?? 0} categories configured`,
      icon: "flight_takeoff",
      iconCls: "bg-light-orange text-travel-orange",
    },
    {
      label: "Gallery Images",
      value: stats.total_gallery_images ?? 0,
      sub: `${stats.active_gallery_images ?? 0} visible on website`,
      icon: "photo_library",
      iconCls: "bg-light-blue text-royal-blue",
    },
    {
      label: "Active Service Categories",
      value: stats.active_categories ?? 0,
      sub: "Across both divisions",
      icon: "category",
      iconCls: "bg-light-orange text-travel-orange",
    },
  ];

  el.innerHTML = cards
    .map(
      (c) => `
    <div class="bg-surface border border-outline-variant rounded-2xl p-5 flex items-start justify-between gap-4">
      <div>
        <p class="text-xs font-label text-muted-grey">${c.label}</p>
        <p class="font-display text-3xl font-bold text-pure-black mt-1">${c.value}</p>
        <p class="text-xs text-muted-grey mt-1">${c.sub}</p>
      </div>
      <div class="w-10 h-10 rounded-xl ${c.iconCls} flex items-center justify-center shrink-0">
        <span class="material-symbols-outlined">${c.icon}</span>
      </div>
    </div>`
    )
    .join("");
}

function renderRecentInquiries(items) {
  const el = document.getElementById("dashboard-recent-inquiries");
  if (!el) return;
  if (!items || items.length === 0) {
    el.innerHTML = `
      <div class="py-12 px-6 text-center space-y-2">
        <div class="w-10 h-10 rounded-xl bg-light-blue text-royal-blue flex items-center justify-center mx-auto">
          <span class="material-symbols-outlined">inbox</span>
        </div>
        <h3 class="font-title text-sm font-semibold text-pure-black">No Inquiries Yet</h3>
        <p class="text-xs text-muted-grey">Customer inquiries submitted through the public website will appear here.</p>
      </div>`;
    return;
  }

  el.innerHTML = `
    <table class="w-full text-left text-sm">
      <thead class="bg-surface-container-low text-xs font-label text-muted-grey border-b border-outline-variant">
        <tr>
          <th class="px-5 py-3">Reference</th>
          <th class="px-5 py-3">Customer</th>
          <th class="px-5 py-3">Mobile</th>
          <th class="px-5 py-3">Division</th>
          <th class="px-5 py-3">Category</th>
          <th class="px-5 py-3">Date</th>
          <th class="px-5 py-3">Status</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-outline-variant">
        ${items
          .map(
            (inq) => `
          <tr class="hover:bg-surface-container-low/60">
            <td class="px-5 py-3 font-mono text-xs text-royal-blue">${escapeHtml(inq.reference_id)}</td>
            <td class="px-5 py-3 font-semibold text-pure-black">${escapeHtml(inq.full_name)}</td>
            <td class="px-5 py-3 text-xs text-muted-grey">${escapeHtml(inq.mobile_number)}</td>
            <td class="px-5 py-3 text-xs">
              <span class="px-2.5 py-0.5 rounded-full ${inq.division === "document" ? "bg-light-blue text-royal-blue" : "bg-light-orange text-on-light-orange"} font-label font-semibold">
                ${inq.division === "document" ? "Document" : "Travel"}
              </span>
            </td>
            <td class="px-5 py-3 text-xs text-muted-grey">${escapeHtml(inq.category_name)}</td>
            <td class="px-5 py-3 text-xs text-muted-grey">${formatDate(inq.created_at)}</td>
            <td class="px-5 py-3 text-xs">
              <span class="px-2.5 py-0.5 rounded-full font-label font-semibold ${STATUS_BADGE[inq.status] || STATUS_BADGE.new}">
                ${escapeHtml(inq.status.replace("_", " "))}
              </span>
            </td>
          </tr>`
          )
          .join("")}
      </tbody>
    </table>`;
}

function renderRecentActivity(items) {
  const el = document.getElementById("dashboard-recent-activity");
  if (!el) return;
  if (!items || items.length === 0) {
    el.innerHTML = `
      <div class="py-8 text-center space-y-2">
        <div class="w-10 h-10 rounded-full bg-surface-container-low text-muted-grey flex items-center justify-center mx-auto">
          <span class="material-symbols-outlined">history</span>
        </div>
        <h3 class="font-title text-sm font-semibold text-pure-black">No Recent Activity</h3>
        <p class="text-xs text-muted-grey">Administrative actions such as service updates, gallery uploads, FAQ edits, and social link changes will appear here.</p>
      </div>`;
    return;
  }

  el.innerHTML = `
    <ul class="divide-y divide-outline-variant">
      ${items
        .map(
          (act) => `
        <li class="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
          <p class="text-xs text-pure-black leading-relaxed">${escapeHtml(act.description)}</p>
          <span class="text-[11px] text-muted-grey whitespace-nowrap">${formatDateTime(act.created_at)}</span>
        </li>`
        )
        .join("")}
    </ul>`;
}

async function initDashboard() {
  const profile = await requireAdminSession("dashboard", "Dashboard");
  if (!profile) return;

  renderStatsSkeleton();
  try {
    const res = await adminApiFetch("/dashboard");
    const data = res.data || {};
    const stats = data.stats || {};
    renderStats(stats);
    renderRecentInquiries(data.recent_inquiries || []);
    renderRecentActivity(data.recent_activity || []);

    document.getElementById("ov-doc-cats").textContent = String(stats.active_document_categories ?? 0);
    document.getElementById("ov-doc-svcs").textContent = String(stats.active_document_services ?? 0);
    document.getElementById("ov-travel-cats").textContent = String(stats.active_travel_categories ?? 0);
    document.getElementById("ov-travel-svcs").textContent = String(stats.active_travel_services ?? 0);
  } catch (err) {
    showToast(err.message || "Failed to load dashboard.", "error");
  }
}

document.addEventListener("DOMContentLoaded", initDashboard);
