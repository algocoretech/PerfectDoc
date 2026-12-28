import {
  initFirebase,
  waitForAuthUser,
  loginWithEmailPassword,
  logoutFirebase,
  sendPasswordReset,
} from "./firebase-auth.js";

function showAlert(msg, type = "error") {
  const el = document.getElementById("login-alert");
  if (!el) return;
  const styles = {
    error: "bg-red-50 border-red-200 text-red-800",
    success: "bg-emerald-50 border-emerald-200 text-emerald-800",
    info: "bg-light-blue border-royal-blue/20 text-on-light-blue",
  };
  el.className = `p-3.5 rounded-xl border text-xs leading-relaxed ${styles[type] || styles.info}`;
  el.textContent = msg;
  el.hidden = false;
}

function hideAlert() {
  const el = document.getElementById("login-alert");
  if (el) el.hidden = true;
}

function friendlyAuthError(err) {
  const code = err?.code || "";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Invalid email or password. Please verify your authorized admin credentials.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many failed login attempts. Please wait a few minutes and try again.";
  }
  if (code === "auth/invalid-email") {
    return "Please enter a valid email address.";
  }
  return err?.message || "Unable to sign in right now.";
}

async function initLoginPage() {
  document.getElementById("login-year").textContent = String(new Date().getFullYear());

  const reason = new URLSearchParams(window.location.search).get("reason");
  if (reason === "session_expired") {
    showAlert("Your session has expired. Please sign in again.", "info");
  } else if (reason === "unauthorized") {
    showAlert("This account is not authorized to access the Perfectdoc admin panel.", "error");
  }

  const { configured, user } = await waitForAuthUser();
  if (!configured) {
    showAlert(
      "Firebase Authentication is not configured yet. Configure FIREBASE_* environment variables on the backend.",
      "info"
    );
  } else if (user) {
    // Verify backend authorization before redirecting
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/v1/admin/account", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.location.replace("/dashboard");
        return;
      }
      await logoutFirebase();
    } catch (_) {
      // Stay on login screen
    }
  }

  const loginForm = document.getElementById("admin-login-form");
  const forgotForm = document.getElementById("forgot-password-form");
  const heading = document.getElementById("login-heading");
  const subtitle = document.getElementById("login-subtitle");

  const pwdInput = document.getElementById("login-password");
  const toggleBtn = document.getElementById("toggle-login-password");
  toggleBtn?.addEventListener("click", () => {
    const isPwd = pwdInput.type === "password";
    pwdInput.type = isPwd ? "text" : "password";
    toggleBtn.querySelector("span").textContent = isPwd ? "visibility_off" : "visibility";
  });

  document.getElementById("show-forgot-btn")?.addEventListener("click", () => {
    hideAlert();
    loginForm.hidden = true;
    forgotForm.hidden = false;
    heading.textContent = "Reset Password";
    subtitle.textContent = "Enter your administrator email to receive a Firebase password reset link.";
  });

  document.getElementById("back-to-login-btn")?.addEventListener("click", () => {
    hideAlert();
    forgotForm.hidden = true;
    loginForm.hidden = false;
    heading.textContent = "Welcome Back";
    subtitle.textContent = "Sign in to manage your Perfectdoc website.";
  });

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAlert();

    const email = document.getElementById("login-email").value.trim();
    const password = pwdInput.value;
    const remember = document.getElementById("login-remember").checked;

    if (!email || !password) {
      showAlert("Please enter both your email address and password.");
      return;
    }

    const btn = document.getElementById("login-submit-btn");
    const label = document.getElementById("login-submit-label");
    btn.disabled = true;
    label.textContent = "Signing In...";

    try {
      const signedInUser = await loginWithEmailPassword(email, password, remember);
      const token = await signedInUser.getIdToken();

      // Verify single-admin authorization with Flask backend
      const verifyRes = await fetch("/api/v1/admin/account", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!verifyRes.ok) {
        const errJson = await verifyRes.json().catch(() => ({}));
        await logoutFirebase();
        showAlert(errJson.message || "Your account is not authorized to access this admin panel.");
        return;
      }

      window.location.replace("/dashboard");
    } catch (err) {
      showAlert(friendlyAuthError(err));
    } finally {
      btn.disabled = false;
      label.textContent = "Login";
    }
  });

  forgotForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAlert();
    const email = document.getElementById("reset-email").value.trim();
    if (!email) {
      showAlert("Please enter your administrator email address.");
      return;
    }

    const btn = document.getElementById("reset-submit-btn");
    const label = document.getElementById("reset-submit-label");
    btn.disabled = true;
    label.textContent = "Sending...";

    try {
      await initFirebase();
      await sendPasswordReset(email);
      showAlert("If this email is registered in Firebase Authentication, a password reset link has been sent.", "success");
    } catch (err) {
      showAlert(friendlyAuthError(err));
    } finally {
      btn.disabled = false;
      label.textContent = "Send Reset Link";
    }
  });
}

document.addEventListener("DOMContentLoaded", initLoginPage);
