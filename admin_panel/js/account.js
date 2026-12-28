import {
  requireAdminSession,
  adminApiFetch,
  escapeHtml,
  showToast,
  confirmDialog,
} from "./admin-common.js";
import { reauthAndUpdatePassword, sendPasswordReset } from "./firebase-auth.js";

const MAX_BYTES = 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

let currentProfile = null;

function renderProfile(profile) {
  currentProfile = profile;
  document.getElementById("acct-display-heading").textContent = profile.display_name || "Authorized Administrator";
  document.getElementById("acct-email-label").textContent = profile.email || "";
  document.getElementById("acct-name-input").value = profile.display_name || "";
  document.getElementById("acct-email-readonly").value = profile.email || "";

  const box = document.getElementById("acct-avatar-box");
  if (profile.avatar_url) {
    box.innerHTML = `<img src="${escapeHtml(profile.avatar_url)}" alt="Administrator avatar" class="w-full h-full object-cover">`;
  } else {
    box.innerHTML = `<span class="material-symbols-outlined text-4xl">person</span>`;
  }
  document.getElementById("acct-remove-avatar-btn").hidden = !profile.avatar_url;
}

function checkPasswordRules(pwd) {
  const checks = {
    len: pwd.length >= 8,
    upper: /[A-Z]/.test(pwd),
    lower: /[a-z]/.test(pwd),
    num: /[0-9]/.test(pwd),
    special: /[^A-Za-z0-9]/.test(pwd),
  };
  Object.entries(checks).forEach(([key, ok]) => {
    const li = document.querySelector(`#pwd-rules-list [data-rule="${key}"]`);
    if (!li) return;
    const icon = li.querySelector("span");
    icon.textContent = ok ? "check_circle" : "radio_button_unchecked";
    li.className = `flex items-center gap-2 ${ok ? "text-emerald-700 font-semibold" : "text-muted-grey"}`;
  });
  return Object.values(checks).every(Boolean);
}

async function initAccountPage() {
  const profile = await requireAdminSession("account", "My Account");
  if (!profile) return;
  renderProfile(profile);

  document.getElementById("acct-profile-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const displayName = document.getElementById("acct-name-input").value.trim();
    if (displayName.length < 2) {
      showToast("Administrator name must be at least 2 characters.", "error");
      return;
    }
    try {
      const res = await adminApiFetch("/account", {
        method: "PATCH",
        body: JSON.stringify({ display_name: displayName }),
      });
      renderProfile(res.data);
      showToast("Profile display name updated.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("acct-avatar-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME.has(file.type)) {
      showToast("Only JPEG, PNG, and WebP profile pictures are allowed.", "error");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      showToast("Profile picture size must not exceed 1 MB.", "error");
      e.target.value = "";
      return;
    }

    const fd = new FormData();
    fd.append("avatar", file);

    try {
      const res = await adminApiFetch("/account/avatar", {
        method: "POST",
        body: fd,
      });
      renderProfile(res.data);
      showToast("Profile picture updated.", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      e.target.value = "";
    }
  });

  document.getElementById("acct-remove-avatar-btn").addEventListener("click", async () => {
    const ok = await confirmDialog({
      title: "Remove Profile Picture?",
      message: "Your administrator profile picture will be removed.",
      confirmLabel: "Remove",
    });
    if (!ok) return;
    try {
      const res = await adminApiFetch("/account/avatar", { method: "DELETE" });
      renderProfile(res.data);
      showToast("Profile picture removed.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.querySelectorAll(".pwd-eye").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.togglePwd);
      const isPwd = input.type === "password";
      input.type = isPwd ? "text" : "password";
      btn.querySelector("span").textContent = isPwd ? "visibility_off" : "visibility";
    });
  });

  document.getElementById("pwd-new").addEventListener("input", (e) => {
    checkPasswordRules(e.target.value);
  });

  document.getElementById("acct-password-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const cur = document.getElementById("pwd-current").value;
    const next = document.getElementById("pwd-new").value;
    const confirm = document.getElementById("pwd-confirm").value;

    if (!cur || !next || !confirm) {
      showToast("Please fill in all password fields.", "error");
      return;
    }
    if (next !== confirm) {
      showToast("New password and confirm password do not match.", "error");
      return;
    }
    if (!checkPasswordRules(next)) {
      showToast("New password does not meet all security requirements.", "error");
      return;
    }

    const btn = document.getElementById("acct-pwd-submit-btn");
    btn.disabled = true;
    try {
      await reauthAndUpdatePassword(cur, next);
      document.getElementById("acct-password-form").reset();
      checkPasswordRules("");
      showToast("Password updated successfully via Firebase Authentication.", "success");
    } catch (err) {
      const code = err?.code || "";
      if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
        showToast("Current password is incorrect.", "error");
      } else {
        showToast(err.message || "Failed to update password.", "error");
      }
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("acct-send-reset-btn").addEventListener("click", async () => {
    if (!currentProfile?.email) return;
    try {
      await sendPasswordReset(currentProfile.email);
      showToast(`Password reset email sent to ${currentProfile.email}.`, "success");
    } catch (err) {
      showToast(err.message || "Unable to send reset email.", "error");
    }
  });
}

document.addEventListener("DOMContentLoaded", initAccountPage);
