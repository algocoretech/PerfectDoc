/**
 * Perfectdoc Public Website Shared Shell, API Client, Accordions, Social Links & Back-to-Top
 */
(function () {
  const API_BASE = "/api/v1/public";

  const SOCIAL_SVG = {
    facebook: '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 9H16V5h-2.5C10.9 5 9 6.9 9 9.5V12H7v4h2v7h4v-7h3l.5-4H13V9.5c0-.3.2-.5.5-.5z"/></svg>',
    instagram: '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10m0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',
    youtube: '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9A28.4 28.4 0 0 0 2 12a28.4 28.4 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28.4 28.4 0 0 0 22 12a28.4 28.4 0 0 0-.4-4.8zM10 15V9l5.2 3L10 15z"/></svg>',
    whatsapp: '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2m5.8 14.1c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.5-.2-1.1-.4-1.9-.7-3.4-1.5-5.6-4.9-5.8-5.1-.2-.3-1.4-1.8-1.4-3.5s.9-2.5 1.2-2.8c.3-.3.7-.4.9-.4h.7c.2 0 .5-.1.8.6l1 2.4c.1.2.1.4 0 .6l-.5.8c-.2.2-.3.4-.1.7.2.3.9 1.5 2 2.4 1.4 1.2 2.5 1.6 2.8 1.8.3.1.5.1.7-.1l.9-1.1c.2-.2.4-.2.7-.1l2.2 1c.3.1.5.2.6.4.1.2.1.9-.1 1.6z"/></svg>',
    linkedin: '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>',
    x: '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L.8 2h6.4l4.4 5.9L18.9 2m-1.1 18h1.7L6.3 3.9H4.5L17.8 20z"/></svg>',
    telegram: '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>',
    other: '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.6 13.4a1 1 0 0 1 0-1.4l2.8-2.8a1 1 0 1 1 1.4 1.4L12 13.4a1 1 0 0 1-1.4 0m-4.2 4.2a3.5 3.5 0 0 1 0-4.95l2.8-2.8a3.5 3.5 0 0 1 4.95 0 .99.99 0 0 1-1.4 1.4 1.5 1.5 0 0 0-2.12 0l-2.8 2.8a1.5 1.5 0 0 0 2.12 2.12l.7-.7a1 1 0 1 1 1.4 1.4l-.7.7a3.5 3.5 0 0 1-4.95 0m9.9-9.9a3.5 3.5 0 0 1 0 4.95l-2.8 2.8a3.5 3.5 0 0 1-4.95 0 1 1 0 1 1 1.4-1.4 1.5 1.5 0 0 0 2.12 0l2.8-2.8a1.5 1.5 0 0 0-2.12-2.12l-.7.7a1 1 0 0 1-1.4-1.4l.7-.7a3.5 3.5 0 0 1 4.95 0z"/></svg>'
  };

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function apiFetch(endpoint, options = {}) {
    const url = endpoint.startsWith("http") ? endpoint : `${API_BASE}${endpoint}`;
    const res = await fetch(url, {
      headers: {
        "Accept": "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
      },
      ...options,
    });
    const json = await res.json().catch(() => ({ success: false, message: "Invalid server response." }));
    if (!res.ok || json.success === false) {
      const err = new Error(json.message || "Request failed.");
      err.status = res.status;
      err.payload = json;
      throw err;
    }
    return json;
  }

  function showToast(message, type = "info") {
    let container = document.getElementById("pd-toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "pd-toast-container";
      container.setAttribute("aria-live", "polite");
      document.body.appendChild(container);
    }
    const colors = {
      success: "bg-emerald-50 border-emerald-200 text-emerald-900",
      error: "bg-red-50 border-red-200 text-red-900",
      info: "bg-light-blue border-royal-blue/20 text-on-light-blue",
    };
    const toast = document.createElement("div");
    toast.className = `px-4 py-3 rounded-lg border shadow-lg text-sm font-label flex items-center gap-2 ${colors[type] || colors.info}`;
    toast.innerHTML = `<span class="flex-1">${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 4500);
  }

  function renderHeader() {
    const mount = document.getElementById("site-header");
    if (!mount) return;
    const activePage = document.body.dataset.page || "";
    const links = [
      { key: "home", label: "Home", href: "/" },
      { key: "about", label: "About Us", href: "/about" },
      { key: "document", label: "Document Services", href: "/document-services" },
      { key: "travel", label: "Travel Services", href: "/travel-services" },
      { key: "gallery", label: "Gallery", href: "/gallery" },
      { key: "contact", label: "Contact Us", href: "/contact" },
    ];

    const navHtml = links
      .map((item) => {
        const isCurrent = activePage === item.key;
        const cls = isCurrent
          ? "font-label text-[15px] font-semibold text-royal-blue border-b-2 border-royal-blue pb-1"
          : "font-label text-[15px] font-semibold text-pure-black/80 hover:text-royal-blue transition-colors";
        return `<a href="${item.href}" ${isCurrent ? 'aria-current="page"' : ""} class="${cls}">${item.label}</a>`;
      })
      .join("");

    const mobileHtml = links
      .map((item) => {
        const isCurrent = activePage === item.key;
        const cls = isCurrent
          ? "px-3 py-2.5 rounded-lg bg-light-blue font-label text-sm font-semibold text-royal-blue"
          : "px-3 py-2.5 rounded-lg font-label text-sm font-semibold text-pure-black/80 hover:bg-surface-container-low";
        return `<a href="${item.href}" ${isCurrent ? 'aria-current="page"' : ""} class="${cls}">${item.label}</a>`;
      })
      .join("");

    mount.innerHTML = `
      <header class="sticky top-0 z-50 bg-surface/95 backdrop-blur-md border-b border-outline-variant">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex items-center justify-between gap-4 h-20">
            <a href="/" class="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue rounded">
              <img src="/assets/logo.jpeg" alt="Perfect Document & Travel Center logo" class="h-12 w-auto object-contain">
            </a>
            <nav aria-label="Primary Navigation" class="hidden lg:flex items-center gap-7">
              ${navHtml}
            </nav>
            <div class="flex items-center gap-3">
              <a href="/contact#inquiry-form" class="hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-[10px] bg-royal-blue hover:bg-royal-blue-hover text-white font-label text-sm font-semibold transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue focus-visible:ring-offset-2">
                Contact Us
              </a>
              <button type="button" id="mobile-menu-toggle" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="Toggle navigation menu" class="lg:hidden inline-flex items-center justify-center p-2.5 rounded-[10px] border border-outline text-pure-black hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue">
                <span class="material-symbols-outlined text-2xl">menu</span>
              </button>
            </div>
          </div>
          <nav id="mobile-nav-drawer" aria-label="Mobile Navigation" hidden class="lg:hidden pb-5 pt-2 border-t border-outline-variant flex flex-col gap-1.5">
            ${mobileHtml}
            <a href="/contact#inquiry-form" class="mt-2 inline-flex items-center justify-center px-5 py-3 rounded-[10px] bg-royal-blue text-white font-label text-sm font-semibold">
              Send an Inquiry
            </a>
          </nav>
        </div>
      </header>
    `;

    const toggleBtn = document.getElementById("mobile-menu-toggle");
    const drawer = document.getElementById("mobile-nav-drawer");
    if (toggleBtn && drawer) {
      toggleBtn.addEventListener("click", () => {
        const expanded = toggleBtn.getAttribute("aria-expanded") === "true";
        toggleBtn.setAttribute("aria-expanded", String(!expanded));
        drawer.hidden = expanded;
      });
    }
  }

  function renderFooter() {
    const mount = document.getElementById("site-footer");
    if (!mount) return;

    mount.innerHTML = `
      <footer class="bg-surface border-t border-outline-variant text-on-surface mt-auto">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
            <div class="lg:col-span-1 space-y-4">
              <a href="/" class="inline-block">
                <img src="/assets/logo.jpeg" alt="Perfectdoc logo" class="h-14 w-auto object-contain">
              </a>
              <p class="text-sm text-muted-grey leading-relaxed">
                Trusted document assistance and travel services under one roof in Dhakol, Zirakpur (Mohali), Punjab.
              </p>
              <div id="footer-social-links" class="flex flex-wrap items-center gap-2.5 pt-1" aria-label="Social Media Links">
                <a href="tel:6009860400" aria-label="Call Perfectdoc" class="w-9 h-9 rounded-full bg-light-blue text-royal-blue flex items-center justify-center hover:bg-royal-blue hover:text-white transition-colors">
                  <span class="material-symbols-outlined text-[18px]">call</span>
                </a>
                <a href="mailto:doc@perfectdoc.in" aria-label="Email Document Desk" class="w-9 h-9 rounded-full bg-light-blue text-royal-blue flex items-center justify-center hover:bg-royal-blue hover:text-white transition-colors">
                  <span class="material-symbols-outlined text-[18px]">mail</span>
                </a>
              </div>
            </div>

            <div>
              <h3 class="font-title text-sm font-semibold text-pure-black uppercase tracking-wider mb-4">Quick Links</h3>
              <ul class="space-y-2.5 text-sm text-muted-grey">
                <li><a href="/" class="hover:text-royal-blue transition-colors">Home</a></li>
                <li><a href="/about" class="hover:text-royal-blue transition-colors">About Us</a></li>
                <li><a href="/gallery" class="hover:text-royal-blue transition-colors">Gallery</a></li>
                <li><a href="/contact" class="hover:text-royal-blue transition-colors">Contact Us</a></li>
              </ul>
            </div>

            <div>
              <h3 class="font-title text-sm font-semibold text-pure-black uppercase tracking-wider mb-4">Document Services</h3>
              <ul class="space-y-2.5 text-sm text-muted-grey">
                <li><a href="/document-services" class="hover:text-royal-blue transition-colors">CSC Services</a></li>
                <li><a href="/document-services" class="hover:text-royal-blue transition-colors">Cyber Cafe Services</a></li>
                <li><a href="/document-services" class="hover:text-royal-blue transition-colors">Online Documentation</a></li>
                <li><a href="/document-services" class="hover:text-royal-blue transition-colors">Government Application Assistance</a></li>
                <li><a href="/document-services" class="hover:text-royal-blue transition-colors">Digital Services</a></li>
              </ul>
            </div>

            <div>
              <h3 class="font-title text-sm font-semibold text-pure-black uppercase tracking-wider mb-4">Travel Services</h3>
              <ul class="space-y-2.5 text-sm text-muted-grey">
                <li><a href="/travel-services" class="hover:text-royal-blue transition-colors">Passport Assistance</a></li>
                <li><a href="/travel-services" class="hover:text-royal-blue transition-colors">Visa Assistance</a></li>
                <li><a href="/travel-services" class="hover:text-royal-blue transition-colors">Tour Packages</a></li>
                <li><a href="/travel-services" class="hover:text-royal-blue transition-colors">Travel Booking</a></li>
                <li><a href="/travel-services" class="hover:text-royal-blue transition-colors">Vehicle Booking</a></li>
              </ul>
            </div>

            <div>
              <h3 class="font-title text-sm font-semibold text-pure-black uppercase tracking-wider mb-4">Contact Information</h3>
              <p class="font-title text-sm font-semibold text-pure-black mb-2">Perfect Document &amp; Travel Center</p>
              <ul class="space-y-2.5 text-sm text-muted-grey">
                <li class="flex items-start gap-2">
                  <span class="material-symbols-outlined text-royal-blue text-[18px] mt-0.5 shrink-0">location_on</span>
                  <span>Sco Number 1 Ms Enclave Near Cozy Homes Dhakol (Zirakpur) Tehsil Sas Nagar Mohali (140603)</span>
                </li>
                <li class="flex items-start gap-2">
                  <span class="material-symbols-outlined text-royal-blue text-[18px] mt-0.5 shrink-0">call</span>
                  <span><a href="tel:6009860400" class="hover:text-royal-blue">6009860400</a> / <a href="tel:6009870300" class="hover:text-royal-blue">6009870300</a></span>
                </li>
                <li class="flex items-start gap-2">
                  <span class="material-symbols-outlined text-travel-orange text-[18px] mt-0.5 shrink-0">mail</span>
                  <span class="break-all">
                    <a href="mailto:doc@perfectdoc.in" class="hover:text-royal-blue block">doc@perfectdoc.in</a>
                    <a href="mailto:travel@perfectdoc.in" class="hover:text-royal-blue block">travel@perfectdoc.in</a>
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div class="mt-12 pt-6 border-t border-outline-variant flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-grey">
            <p>&copy; <span id="footer-year">2026</span> Perfect Document &amp; Travel Center (Perfectdoc). All rights reserved.</p>
            <div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <a href="/privacy-policy" class="hover:text-royal-blue transition-colors">Privacy Policy</a>
              <a href="/refund-cancellation-policy" class="hover:text-royal-blue transition-colors">Refund &amp; Cancellation</a>
              <a href="/terms-and-conditions" class="hover:text-royal-blue transition-colors">Terms &amp; Conditions</a>
              <a href="/cookie-policy" class="hover:text-royal-blue transition-colors">Cookie Policy</a>
              <a href="/disclaimer" class="hover:text-royal-blue transition-colors">Disclaimer</a>
            </div>
          </div>
        </div>
      </footer>
    `;

    const yearEl = document.getElementById("footer-year");
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }
    loadFooterSocialLinks();
  }

  async function loadFooterSocialLinks() {
    const container = document.getElementById("footer-social-links");
    if (!container) return;
    try {
      const res = await apiFetch("/social-links");
      const items = res.data || [];
      if (items.length === 0) return;

      const socialHtml = items
        .map((item) => {
          const icon = SOCIAL_SVG[item.platform] || SOCIAL_SVG.other;
          const title = escapeHtml(item.label || item.platform);
          return `<a href="${escapeHtml(item.profile_url)}" target="_blank" rel="noopener noreferrer" aria-label="${title}" title="${title}" class="w-9 h-9 rounded-full bg-light-blue text-royal-blue flex items-center justify-center hover:bg-royal-blue hover:text-white transition-colors">${icon}</a>`;
        })
        .join("");

      container.innerHTML = socialHtml;
    } catch (_) {
      // Keep fallback contact icon buttons silently
    }
  }

  function renderBackToTop() {
    if (document.getElementById("back-to-top")) return;
    const btn = document.createElement("button");
    btn.id = "back-to-top";
    btn.type = "button";
    btn.setAttribute("aria-label", "Back to top");
    btn.className = "w-11 h-11 rounded-full bg-royal-blue hover:bg-royal-blue-hover text-white shadow-lg flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue focus-visible:ring-offset-2";
    btn.innerHTML = '<span class="material-symbols-outlined">arrow_upward</span>';
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    document.body.appendChild(btn);

    window.addEventListener(
      "scroll",
      () => {
        if (window.scrollY > 360) {
          btn.classList.add("visible");
        } else {
          btn.classList.remove("visible");
        }
      },
      { passive: true }
    );
  }

  function renderFaqs(containerEl, faqs, updateSchema = false) {
    if (!containerEl) return;
    if (!faqs || faqs.length === 0) {
      containerEl.innerHTML = `
        <div class="bg-surface-container-low border border-outline-variant rounded-xl p-8 text-center">
          <p class="text-sm text-muted-grey">Frequently asked questions will appear here shortly.</p>
        </div>
      `;
      return;
    }

    containerEl.innerHTML = faqs
      .map(
        (faq, idx) => `
        <div class="faq-item bg-surface border border-outline-variant rounded-xl overflow-hidden transition-colors" data-open="${idx === 0 ? "true" : "false"}">
          <button type="button" class="faq-trigger w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-royal-blue" aria-expanded="${idx === 0 ? "true" : "false"}">
            <span class="font-title text-base font-semibold text-pure-black">${escapeHtml(faq.question)}</span>
            <span class="material-symbols-outlined faq-chevron text-royal-blue shrink-0">expand_more</span>
          </button>
          <div class="faq-answer-wrap">
            <div class="faq-answer-inner">
              <div class="px-6 pb-5 pt-1 text-sm text-muted-grey leading-relaxed border-t border-outline-variant/60">
                ${escapeHtml(faq.answer).replace(/\n/g, "<br>")}
              </div>
            </div>
          </div>
        </div>
      `
      )
      .join("");

    containerEl.querySelectorAll(".faq-trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const item = trigger.closest(".faq-item");
        const isOpen = item.getAttribute("data-open") === "true";
        item.setAttribute("data-open", String(!isOpen));
        trigger.setAttribute("aria-expanded", String(!isOpen));
      });
    });

    if (updateSchema) {
      let ldScript = document.getElementById("faq-jsonld");
      if (!ldScript) {
        ldScript = document.createElement("script");
        ldScript.type = "application/ld+json";
        ldScript.id = "faq-jsonld";
        document.head.appendChild(ldScript);
      }
      ldScript.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: f.answer,
          },
        })),
      });
    }
  }

  function renderSkeletonCards(count = 6, colsClass = "grid-cols-1 md:grid-cols-2 lg:grid-cols-3") {
    const cards = Array.from({ length: count })
      .map(
        () => `
        <div class="bg-surface border border-outline-variant rounded-xl p-6 space-y-4">
          <div class="w-11 h-11 skeleton-box"></div>
          <div class="h-5 w-2/3 skeleton-box"></div>
          <div class="h-4 w-full skeleton-box"></div>
          <div class="h-4 w-4/5 skeleton-box"></div>
        </div>`
      )
      .join("");
    return `<div class="grid ${colsClass} gap-6">${cards}</div>`;
  }

  function renderCookieConsent() {
    const STORAGE_KEY = "perfectdoc_cookie_consent_v1";
    try {
      if (localStorage.getItem(STORAGE_KEY) === "accepted") return;
    } catch (_) {}

    if (document.getElementById("pd-cookie-banner")) return;

    const banner = document.createElement("div");
    banner.id = "pd-cookie-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", "Cookie Consent");
    banner.className = "fixed bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-md z-50 bg-surface border border-outline-variant rounded-2xl shadow-xl p-5 space-y-3";
    banner.innerHTML = `
      <div class="flex items-start gap-3">
        <div class="w-9 h-9 rounded-lg bg-light-blue text-royal-blue flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-[20px]">cookie</span>
        </div>
        <div class="space-y-1">
          <h3 class="font-title text-sm font-semibold text-pure-black">We Use Essential Cookies</h3>
          <p class="text-xs text-muted-grey leading-relaxed">
            Perfectdoc uses essential cookies and browser storage to remember your preferences and keep inquiry forms secure.
            Read our <a href="/cookie-policy" class="text-royal-blue underline">Cookie Policy</a> and <a href="/privacy-policy" class="text-royal-blue underline">Privacy Policy</a>.
          </p>
        </div>
      </div>
      <div class="flex items-center justify-end gap-2.5 pt-1">
        <a href="/cookie-policy" class="px-3.5 py-2 rounded-[10px] border border-outline text-xs font-label font-semibold text-pure-black hover:bg-surface-container-low transition-colors">
          Learn More
        </a>
        <button type="button" id="pd-accept-cookies-btn" class="px-4 py-2 rounded-[10px] bg-royal-blue hover:bg-royal-blue-hover text-white text-xs font-label font-semibold transition-colors">
          Accept Cookies
        </button>
      </div>
    `;
    document.body.appendChild(banner);

    document.getElementById("pd-accept-cookies-btn")?.addEventListener("click", () => {
      try {
        localStorage.setItem(STORAGE_KEY, "accepted");
      } catch (_) {}
      banner.remove();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderHeader();
    renderFooter();
    renderBackToTop();
    renderCookieConsent();
  });

  window.PerfectdocPublic = {
    apiFetch,
    escapeHtml,
    showToast,
    renderFaqs,
    renderSkeletonCards,
    SOCIAL_SVG,
  };
})();
