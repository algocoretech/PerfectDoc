/**
 * Shared Admin Panel Shell, Auth Guard, API Client, Confirmation Modal & Toasts
 */
import { waitForAuthUser, getFreshIdToken, logoutFirebase } from "./firebase-auth.js";

export function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatDate(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr.endsWith("Z") ? isoStr : `${isoStr}Z`);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr.endsWith("Z") ? isoStr : `${isoStr}Z`);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function showToast(message, type = "info") {
  let container = document.getElementById("admin-toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "admin-toast-container";
    container.setAttribute("aria-live", "polite");
    document.body.appendChild(container);
  }
  const styles = {
    success: "bg-emerald-50 border-emerald-200 text-emerald-900",
    error: "bg-red-50 border-red-200 text-red-900",
    info: "bg-light-blue border-royal-blue/20 text-on-light-blue",
  };
  const toast = document.createElement("div");
  toast.className = `px-4 py-3 rounded-xl border shadow-lg text-sm font-label flex items-center gap-2 ${styles[type] || styles.info}`;
  toast.innerHTML = `<span class="flex-1">${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4500);
}

export function confirmDialog({ title, message, confirmLabel = "Delete", danger = true }) {
  return new Promise((resolve) => {
    const existing = document.getElementById("admin-confirm-modal");
    if (existing) existing.remove();

    const modal = document.createElement("div");
    modal.id = "admin-confirm-modal";
    modal.className = "fixed inset-0 z-[90] pd-modal-backdrop flex items-center justify-center p-4";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `
      <div class="bg-surface border border-outline-variant rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-full ${danger ? "bg-red-100 text-red-700" : "bg-light-blue text-royal-blue"} flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined">${danger ? "warning" : "help"}</span>
          </div>
          <div class="space-y-1">
            <h2 class="font-headline text-lg font-bold text-pure-black">${escapeHtml(title)}</h2>
            <p class="text-sm text-muted-grey leading-relaxed">${escapeHtml(message)}</p>
          </div>
        </div>
        <div class="flex items-center justify-end gap-3 pt-2">
          <button type="button" id="confirm-cancel-btn" class="px-4 py-2 rounded-[10px] border border-outline text-sm font-label font-semibold text-pure-black hover:bg-surface-container-low">Cancel</button>
          <button type="button" id="confirm-ok-btn" class="px-5 py-2 rounded-[10px] ${danger ? "bg-red-600 hover:bg-red-700" : "bg-royal-blue hover:bg-royal-blue-hover"} text-white text-sm font-label font-semibold">${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const finish = (val) => {
      modal.remove();
      resolve(val);
    };
    modal.querySelector("#confirm-cancel-btn").addEventListener("click", () => finish(false));
    modal.querySelector("#confirm-ok-btn").addEventListener("click", () => finish(true));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) finish(false);
    });
  });
}

export async function adminApiFetch(endpoint, options = {}) {
  const token = await getFreshIdToken(false);
  if (!token) {
    window.location.replace("/login?reason=session_expired");
    throw new Error("Session expired.");
  }

  const url = endpoint.startsWith("http") ? endpoint : `/api/v1/admin${endpoint}`;
  const isFormData = options.body instanceof FormData;
  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
    ...(!isFormData && options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(url, { ...options, headers });
  const json = await res.json().catch(() => ({ success: false, message: "Invalid server response." }));

  if (res.status === 401 || res.status === 403) {
    await logoutFirebase().catch(() => {});
    window.location.replace(`/login?reason=${res.status === 403 ? "unauthorized" : "session_expired"}`);
    throw new Error(json.message || "Authentication failed.");
  }

  if (!res.ok || json.success === false) {
    const err = new Error(json.message || "Operation failed.");
    err.status = res.status;
    throw err;
  }
  return json;
}

export async function uploadWithProgress(endpoint, method, formData, onProgress) {
  const token = await getFreshIdToken(false);
  if (!token) {
    window.location.replace("/login?reason=session_expired");
    throw new Error("Session expired.");
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `/api/v1/admin${endpoint}`, true);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Accept", "application/json");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === "function") {
        const pct = Math.round((event.loaded / event.total) * 100);
        onProgress(pct);
      }
    };

    xhr.onload = async () => {
      let json = {};
      try {
        json = JSON.parse(xhr.responseText || "{}");
      } catch (_) {
        json = { success: false, message: "Invalid server response." };
      }

      if (xhr.status === 401 || xhr.status === 403) {
        await logoutFirebase().catch(() => {});
        window.location.replace("/login?reason=session_expired");
        reject(new Error(json.message || "Authentication required."));
        return;
      }

      if (xhr.status >= 200 && xhr.status < 300 && json.success !== false) {
        resolve(json);
      } else {
        reject(new Error(json.message || "Upload failed."));
      }
    };

    xhr.onerror = () => reject(new Error("Network error during upload."));
    xhr.send(formData);
  });
}

function renderShell(activeKey, pageTitle, adminProfile) {
  const navItems = [
    { key: "dashboard", label: "Dashboard", href: "/dashboard", icon: "dashboard" },
    { key: "services", label: "Services & Categories", href: "/services", icon: "category" },
    { key: "inquiries", label: "Inquiries", href: "/inquiries", icon: "inbox" },
    { key: "gallery", label: "Gallery", href: "/gallery", icon: "photo_library" },
  ];
  const secondaryItems = [
    { key: "home-faqs", label: "Home Page FAQs", href: "/home-faqs", icon: "help" },
    { key: "contact-faqs", label: "Contact Page FAQs", href: "/contact-faqs", icon: "quiz" },
    { key: "social-media", label: "Social Media", href: "/social-media", icon: "share" },
    { key: "legal-documents", label: "Legal Documents", href: "/legal-documents", icon: "gavel" },
  ];

  const makeLink = (item) => {
    const active = activeKey === item.key;
    const cls = active
      ? "bg-light-blue text-royal-blue font-semibold"
      : "text-pure-black/80 hover:bg-surface-container-low hover:text-royal-blue";
    return `
      <a href="${item.href}" class="flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-sm font-label transition-colors ${cls}">
        <span class="material-symbols-outlined text-[20px]">${item.icon}</span>
        <span>${item.label}</span>
      </a>`;
  };

  const sidebarMount = document.getElementById("admin-sidebar-mount");
  if (sidebarMount) {
    sidebarMount.innerHTML = `
      <div id="admin-mobile-backdrop" class="fixed inset-0 z-40 bg-black/40 lg:hidden" hidden></div>
      <aside id="admin-sidebar" class="fixed inset-y-0 left-0 z-50 w-64 bg-surface border-r border-outline-variant flex flex-col justify-between transform -translate-x-full lg:translate-x-0 lg:static transition-transform duration-200">
        <div class="p-4 space-y-6">
          <div class="flex items-center justify-between px-2 pt-1">
            <a href="/dashboard" class="flex items-center gap-2.5">
              <img src="/assets/logo.jpeg" alt="Perfectdoc Logo" class="h-10 w-auto object-contain">
              <span class="font-title text-sm font-bold text-royal-blue">Admin</span>
            </a>
            <button type="button" id="sidebar-close-btn" class="lg:hidden p-1.5 rounded-lg text-muted-grey hover:bg-surface-container-low" aria-label="Close sidebar">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <nav aria-label="Admin Navigation" class="space-y-1">
            ${navItems.map(makeLink).join("")}
            <div class="my-3 border-t border-outline-variant"></div>
            ${secondaryItems.map(makeLink).join("")}
          </nav>
        </div>

        <div class="p-4 border-t border-outline-variant space-y-1">
          <a href="/account" class="flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-sm font-label transition-colors ${activeKey === "account" ? "bg-light-blue text-royal-blue font-semibold" : "text-pure-black/80 hover:bg-surface-container-low"}">
            <span class="material-symbols-outlined text-[20px]">manage_accounts</span>
            <span>My Account</span>
          </a>
          <button type="button" id="sidebar-logout-btn" class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-sm font-label text-pure-black/80 hover:bg-red-50 hover:text-red-700 transition-colors">
            <span class="material-symbols-outlined text-[20px]">logout</span>
            <span>Logout</span>
          </button>
        </div>
      </aside>
    `;
  }

  const topbarMount = document.getElementById("admin-topbar-mount");
  if (topbarMount) {
    const displayName = adminProfile?.display_name || "Administrator";
    const avatarHtml = adminProfile?.avatar_url
      ? `<img src="${escapeHtml(adminProfile.avatar_url)}" alt="Admin avatar" class="w-7 h-7 rounded-full object-cover">`
      : `<span class="w-7 h-7 rounded-full bg-royal-blue text-white flex items-center justify-center"><span class="material-symbols-outlined text-[16px]">person</span></span>`;

    topbarMount.innerHTML = `
      <header class="sticky top-0 z-30 bg-surface border-b border-outline-variant px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <button type="button" id="sidebar-open-btn" class="lg:hidden p-2 rounded-lg border border-outline text-pure-black hover:bg-surface-container-low" aria-label="Open menu">
            <span class="material-symbols-outlined">menu</span>
          </button>
          <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-sm">
            ${activeKey === "dashboard"
              ? `<span class="font-title font-semibold text-pure-black">Dashboard</span>`
              : `<a href="/dashboard" class="text-muted-grey hover:text-royal-blue">Dashboard</a><span class="text-muted-grey">/</span><span class="font-title font-semibold text-pure-black">${escapeHtml(pageTitle)}</span>`
            }
          </nav>
        </div>

        <div class="flex items-center gap-3">
          <a href="/account" class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-light-blue/70 hover:bg-light-blue text-on-light-blue text-xs font-label font-semibold transition-colors">
            ${avatarHtml}
            <span class="hidden sm:inline">${escapeHtml(displayName)}</span>
          </a>
          <button type="button" id="topbar-logout-btn" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-outline bg-surface hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-label font-semibold transition-colors">
            <span class="material-symbols-outlined text-[17px]">logout</span>
            <span class="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>
    `;
  }

  // Mobile sidebar toggles
  const sidebar = document.getElementById("admin-sidebar");
  const backdrop = document.getElementById("admin-mobile-backdrop");
  const openBtn = document.getElementById("sidebar-open-btn");
  const closeBtn = document.getElementById("sidebar-close-btn");

  const closeSidebar = () => {
    sidebar?.classList.add("-translate-x-full");
    if (backdrop) backdrop.hidden = true;
  };
  const openSidebar = () => {
    sidebar?.classList.remove("-translate-x-full");
    if (backdrop) backdrop.hidden = false;
  };
  openBtn?.addEventListener("click", openSidebar);
  closeBtn?.addEventListener("click", closeSidebar);
  backdrop?.addEventListener("click", closeSidebar);

  const handleLogout = async () => {
    await logoutFirebase().catch(() => {});
    window.location.replace("/login");
  };
  document.getElementById("sidebar-logout-btn")?.addEventListener("click", handleLogout);
  document.getElementById("topbar-logout-btn")?.addEventListener("click", handleLogout);
}

export async function requireAdminSession(activeKey, pageTitle) {
  const { configured, user } = await waitForAuthUser();
  if (!configured || !user) {
    window.location.replace("/login");
    return null;
  }

  try {
    const profileRes = await adminApiFetch("/account");
    const profile = profileRes.data || {};
    renderShell(activeKey, pageTitle, profile);
    const guard = document.getElementById("auth-guard-screen");
    if (guard) guard.hidden = true;
    const shell = document.getElementById("admin-app-shell");
    if (shell) shell.hidden = false;
    return profile;
  } catch (_) {
    return null;
  }
}
