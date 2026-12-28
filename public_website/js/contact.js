(function () {
  const { apiFetch, escapeHtml, renderFaqs, showToast } = window.PerfectdocPublic;

  let categories = [];
  let services = [];
  let publicConfig = null;
  let recaptchaLoaded = false;

  function loadRecaptchaScript(siteKey) {
    if (!siteKey || recaptchaLoaded) return Promise.resolve();
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
      s.async = true;
      s.onload = () => {
        recaptchaLoaded = true;
        resolve();
      };
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
  }

  async function getRecaptchaToken() {
    const siteKey = publicConfig?.recaptcha_site_key;
    const action = publicConfig?.recaptcha_action || "inquiry_submit";
    if (!siteKey) return "";
    await loadRecaptchaScript(siteKey);
    if (!window.grecaptcha || !window.grecaptcha.execute) return "";
    return new Promise((resolve) => {
      window.grecaptcha.ready(() => {
        window.grecaptcha
          .execute(siteKey, { action })
          .then((token) => resolve(token))
          .catch(() => resolve(""));
      });
    });
  }

  function selectedDivision() {
    const checked = document.querySelector('input[name="division"]:checked');
    return checked ? checked.value : "document";
  }

  function updateDivisionCardsUI() {
    const div = selectedDivision();
    document.querySelectorAll(".division-card").forEach((card) => {
      const input = card.querySelector('input[name="division"]');
      const active = input && input.value === div;
      card.classList.remove("border-2", "border-royal-blue", "bg-light-blue/40", "border-travel-orange", "bg-light-orange/40", "border", "border-outline", "bg-surface");
      if (active && div === "document") {
        card.classList.add("border-2", "border-royal-blue", "bg-light-blue/40");
      } else if (active && div === "travel") {
        card.classList.add("border-2", "border-travel-orange", "bg-light-orange/40");
      } else {
        card.classList.add("border", "border-outline", "bg-surface");
      }
    });
  }

  function populateCategoryDropdown(preselectCategoryId = null) {
    const div = selectedDivision();
    const catSelect = document.getElementById("inq-category");
    if (!catSelect) return;

    const filteredCats = categories.filter((c) => c.division === div);
    catSelect.innerHTML = `<option value="">Select a service category</option>` +
      filteredCats
        .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
        .join("") +
      `<option value="other">Other ${div === "document" ? "Document" : "Travel"} Service</option>`;

    if (preselectCategoryId && filteredCats.some((c) => String(c.id) === String(preselectCategoryId))) {
      catSelect.value = String(preselectCategoryId);
    }
    populateServiceDropdown();
  }

  function populateServiceDropdown(preselectServiceId = null) {
    const div = selectedDivision();
    const catVal = document.getElementById("inq-category")?.value;
    const svcSelect = document.getElementById("inq-service");
    if (!svcSelect) return;

    const filtered = services.filter((s) => {
      if (s.division !== div) return false;
      if (catVal && catVal !== "other") {
        return String(s.category_id) === String(catVal);
      }
      return true;
    });

    svcSelect.innerHTML = `<option value="">Any / General in category</option>` +
      filtered.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");

    if (preselectServiceId && filtered.some((s) => String(s.id) === String(preselectServiceId))) {
      svcSelect.value = String(preselectServiceId);
    }
  }

  function clearFieldErrors() {
    document.getElementById("inquiry-error-banner").hidden = true;
    ["err-full-name", "err-mobile", "err-email", "err-category", "err-message", "err-consents"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = true;
        el.textContent = "";
      }
    });
  }

  function showFieldError(id, msg) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = msg;
      el.hidden = false;
    }
  }

  function validateForm() {
    clearFieldErrors();
    let valid = true;

    const fullName = document.getElementById("inq-full-name").value.trim();
    const mobile = document.getElementById("inq-mobile").value.trim();
    const email = document.getElementById("inq-email").value.trim();
    const categoryVal = document.getElementById("inq-category").value;
    const message = document.getElementById("inq-message").value.trim();

    if (fullName.length < 2) {
      showFieldError("err-full-name", "Please enter your full name.");
      valid = false;
    }

    const digits = mobile.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      showFieldError("err-mobile", "Please enter a valid 10 to 15 digit mobile number.");
      valid = false;
    }

    if (email && !/^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/.test(email)) {
      showFieldError("err-email", "Please enter a valid email address.");
      valid = false;
    }

    if (!categoryVal) {
      showFieldError("err-category", "Please select a service category.");
      valid = false;
    }

    if (message.length < 10) {
      showFieldError("err-message", "Please enter at least 10 characters describing your requirement.");
      valid = false;
    }

    const consentData = document.getElementById("inq-consent-data")?.checked;
    const consentAge = document.getElementById("inq-consent-age")?.checked;
    const consentPrivacy = document.getElementById("inq-consent-privacy")?.checked;
    if (!consentData || !consentAge || !consentPrivacy) {
      showFieldError(
        "err-consents",
        "Please check all three declarations (data accuracy, 18+ age confirmation, and Privacy Policy acceptance)."
      );
      valid = false;
    }

    return valid;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validateForm()) return;

    const submitBtn = document.getElementById("inq-submit-btn");
    const submitLabel = document.getElementById("inq-submit-label");
    const errorBanner = document.getElementById("inquiry-error-banner");

    submitBtn.disabled = true;
    submitLabel.textContent = "Submitting Inquiry...";

    try {
      const recaptchaToken = await getRecaptchaToken();
      if (publicConfig?.recaptcha_enabled && !recaptchaToken) {
        throw new Error(
          "Google reCAPTCHA v3 could not generate a verification token on this domain. If testing locally, add 127.0.0.1 and localhost to your reCAPTCHA v3 Domains list, or call 6009860400."
        );
      }
      const catSelect = document.getElementById("inq-category");
      const svcSelect = document.getElementById("inq-service");
      const catVal = catSelect.value;
      const catText = catSelect.options[catSelect.selectedIndex]?.text || "";
      const svcVal = svcSelect.value;
      const svcText = svcVal ? svcSelect.options[svcSelect.selectedIndex]?.text || "" : "";

      const payload = {
        full_name: document.getElementById("inq-full-name").value.trim(),
        mobile_number: document.getElementById("inq-mobile").value.trim(),
        email: document.getElementById("inq-email").value.trim(),
        division: selectedDivision(),
        category_id: catVal !== "other" ? Number(catVal) : null,
        category_name: catText,
        service_id: svcVal ? Number(svcVal) : null,
        service_name: svcText,
        subject: document.getElementById("inq-subject").value.trim(),
        message: document.getElementById("inq-message").value.trim(),
        consent_data: Boolean(document.getElementById("inq-consent-data")?.checked),
        consent_age: Boolean(document.getElementById("inq-consent-age")?.checked),
        consent_privacy: Boolean(document.getElementById("inq-consent-privacy")?.checked),
        recaptcha_token: recaptchaToken,
      };

      const res = await apiFetch("/inquiries", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      document.getElementById("inquiry-ref-id").textContent = res.data?.reference_id || "";
      document.getElementById("public-inquiry-form").hidden = true;
      document.getElementById("inquiry-success-panel").hidden = false;
      showToast("Inquiry submitted successfully!", "success");
    } catch (err) {
      errorBanner.textContent = err.message || "Unable to submit your inquiry right now. Please call us directly at 6009860400.";
      errorBanner.hidden = false;
      showToast(err.message || "Submission failed.", "error");
    } finally {
      submitBtn.disabled = false;
      submitLabel.textContent = "Submit Inquiry";
    }
  }

  async function initContact() {
    const params = new URLSearchParams(window.location.search);
    const paramDivision = params.get("division");
    const paramCategoryId = params.get("category_id");
    const paramServiceId = params.get("service_id");

    if (paramDivision === "travel" || paramDivision === "document") {
      const radio = document.querySelector(`input[name="division"][value="${paramDivision}"]`);
      if (radio) radio.checked = true;
    }
    updateDivisionCardsUI();

    document.querySelectorAll('input[name="division"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        updateDivisionCardsUI();
        populateCategoryDropdown();
      });
    });

    document.getElementById("inq-category")?.addEventListener("change", () => {
      populateServiceDropdown();
    });

    document.getElementById("public-inquiry-form")?.addEventListener("submit", handleSubmit);
    document.getElementById("inquiry-another-btn")?.addEventListener("click", () => {
      document.getElementById("public-inquiry-form").reset();
      updateDivisionCardsUI();
      populateCategoryDropdown();
      clearFieldErrors();
      document.getElementById("inquiry-success-panel").hidden = true;
      document.getElementById("public-inquiry-form").hidden = false;
    });

    const faqsEl = document.getElementById("contact-faqs-list");
    if (faqsEl) faqsEl.innerHTML = `<div class="h-16 skeleton-box"></div><div class="h-16 skeleton-box"></div>`;

    try {
      const [cfgRes, catRes, svcRes, faqRes] = await Promise.all([
        apiFetch("/config"),
        apiFetch("/categories"),
        apiFetch("/services?per_page=100"),
        apiFetch("/faqs?page_type=contact"),
      ]);

      publicConfig = cfgRes.data || {};
      if (publicConfig.recaptcha_site_key) {
        loadRecaptchaScript(publicConfig.recaptcha_site_key);
      }

      categories = catRes.data || [];
      services = svcRes.data || [];
      populateCategoryDropdown(paramCategoryId);
      if (paramServiceId) {
        populateServiceDropdown(paramServiceId);
      }

      renderFaqs(faqsEl, faqRes.data || [], true);
    } catch (_) {
      populateCategoryDropdown();
      if (faqsEl) faqsEl.innerHTML = `<div class="p-6 rounded-xl bg-red-50 text-red-800 text-sm">Unable to load FAQs right now.</div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", initContact);
})();
