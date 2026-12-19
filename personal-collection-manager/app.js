(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => api.initApp());
    } else {
      api.initApp();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const THEME_STORAGE_KEY = "pcm_theme";

  function normalizeString(value) {
    return typeof value === "string" ? value.trim() : String(value == null ? "" : value).trim();
  }

  function validateName(value) {
    const trimmed = normalizeString(value);
    if (!trimmed) {
      return { valid: false, message: "Please enter an item name.", value: "" };
    }
    return { valid: true, message: "", value: trimmed };
  }

  function validateCategory(value) {
    const trimmed = normalizeString(value);
    if (!trimmed) {
      return { valid: false, message: "Please select a category.", value: "" };
    }
    return { valid: true, message: "", value: trimmed };
  }

  function validatePrice(value) {
    const trimmed = normalizeString(value);
    if (!trimmed) {
      return { valid: false, message: "Please enter a price.", value: null };
    }
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) {
      return { valid: false, message: "Please enter a valid number (e.g. 19.99).", value: null };
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      return { valid: false, message: "Please enter a valid finite number.", value: null };
    }
    if (num < 0) {
      return { valid: false, message: "Price must be 0 or greater.", value: null };
    }
    return { valid: true, message: "", value: num };
  }

  function validatePurchaseDate(value) {
    const trimmed = normalizeString(value);
    if (!trimmed) {
      return { valid: false, message: "Please select a purchase date.", value: "" };
    }
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (isoMatch) {
      const year = Number(isoMatch[1]);
      const month = Number(isoMatch[2]);
      const day = Number(isoMatch[3]);
      const dt = new Date(Date.UTC(year, month - 1, day));
      const isValidCalendarDate =
        dt.getUTCFullYear() === year &&
        dt.getUTCMonth() === month - 1 &&
        dt.getUTCDate() === day;
      if (!isValidCalendarDate) {
        return { valid: false, message: "Please enter a valid purchase date.", value: "" };
      }
      return { valid: true, message: "", value: trimmed };
    }
    const parsed = Date.parse(trimmed);
    if (Number.isNaN(parsed)) {
      return { valid: false, message: "Please enter a valid purchase date.", value: "" };
    }
    return { valid: true, message: "", value: trimmed };
  }

  function validateStatus(value) {
    const trimmed = normalizeString(value);
    if (!trimmed) {
      return { valid: false, message: "Please select a status.", value: "" };
    }
    return { valid: true, message: "", value: trimmed };
  }

  function validateDescription(value) {
    return { valid: true, message: "", value: normalizeString(value) };
  }

  function validateItemForm(fields) {
    const input = fields || {};
    const results = {
      name: validateName(input.name),
      category: validateCategory(input.category),
      price: validatePrice(input.price),
      purchaseDate: validatePurchaseDate(input.purchaseDate),
      status: validateStatus(input.status),
      description: validateDescription(input.description),
    };

    const valid = Object.values(results).every((res) => res.valid);
    return {
      valid,
      results,
      values: {
        name: results.name.value,
        category: results.category.value,
        price: results.price.value,
        purchaseDate: results.purchaseDate.value,
        status: results.status.value,
        description: results.description.value,
      },
    };
  }

  function formatPrice(amount) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
  }

  function readStoredTheme() {
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") {
        return stored;
      }
    } catch (_) {
      // Ignore storage access errors in restricted environments.
    }
    return null;
  }

  function saveStoredTheme(theme) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (_) {
      // Ignore storage access errors in restricted environments.
    }
  }

  function applyTheme(theme, toggleBtn) {
    const normalized = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", normalized);
    if (!toggleBtn) return;

    const isDark = normalized === "dark";
    toggleBtn.setAttribute("aria-pressed", String(isDark));
    toggleBtn.setAttribute(
      "aria-label",
      isDark ? "Switch to light theme" : "Switch to dark theme"
    );

    const iconEl = toggleBtn.querySelector("[data-theme-icon], .theme-icon");
    const labelEl = toggleBtn.querySelector("[data-theme-label], .theme-label");
    if (iconEl || labelEl) {
      if (iconEl) iconEl.textContent = isDark ? "☀️" : "🌙";
      if (labelEl) labelEl.textContent = isDark ? "Light Mode" : "Dark Mode";
    } else {
      toggleBtn.textContent = isDark ? "☀️ Light Mode" : "🌙 Dark Mode";
    }
  }

  function initThemeToggle() {
    const toggleBtn = document.getElementById("theme-toggle");
    const initialAttr = document.documentElement.getAttribute("data-theme");
    const initialTheme =
      readStoredTheme() || (initialAttr === "dark" ? "dark" : "light");

    applyTheme(initialTheme, toggleBtn);

    if (!toggleBtn) return;
    toggleBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      applyTheme(next, toggleBtn);
      saveStoredTheme(next);
    });
  }

  function setFieldValidationState(inputEl, errorEl, result) {
    if (!inputEl) return;
    if (!result.valid) {
      inputEl.classList.add("is-invalid");
      inputEl.setAttribute("aria-invalid", "true");
      if (errorEl) errorEl.textContent = result.message;
    } else {
      inputEl.classList.remove("is-invalid");
      inputEl.removeAttribute("aria-invalid");
      if (errorEl) errorEl.textContent = "";
    }
  }

  function clearFeedback(feedbackEl) {
    if (!feedbackEl) return;
    feedbackEl.textContent = "";
    feedbackEl.classList.remove("feedback-success", "feedback-error");
  }

  function showFeedback(feedbackEl, type, message) {
    if (!feedbackEl) return;
    feedbackEl.classList.remove("feedback-success", "feedback-error");
    feedbackEl.classList.add(type === "success" ? "feedback-success" : "feedback-error");
    feedbackEl.textContent = message;
  }

  function initItemForm() {
    const form = document.getElementById("item-form");
    if (!form) return;

    const feedbackEl = document.getElementById("form-feedback");
    const resetBtn = document.getElementById("reset-btn");

    const fieldConfigs = [
      {
        key: "name",
        input: document.getElementById("item-name"),
        error: document.getElementById("error-name"),
        validate: validateName,
        events: ["input"],
      },
      {
        key: "category",
        input: document.getElementById("item-category"),
        error: document.getElementById("error-category"),
        validate: validateCategory,
        events: ["change"],
      },
      {
        key: "price",
        input: document.getElementById("item-price"),
        error: document.getElementById("error-price"),
        validate: validatePrice,
        events: ["input"],
      },
      {
        key: "purchaseDate",
        input: document.getElementById("item-date"),
        error: document.getElementById("error-date"),
        validate: validatePurchaseDate,
        events: ["change", "input"],
      },
      {
        key: "status",
        input: document.getElementById("item-status"),
        error: document.getElementById("error-status"),
        validate: validateStatus,
        events: ["change"],
      },
      {
        key: "description",
        input: document.getElementById("item-description"),
        error: document.getElementById("error-description"),
        validate: validateDescription,
        events: ["input"],
      },
    ];

    const touched = new Set();

    function clearAllFieldStates() {
      touched.clear();
      for (const cfg of fieldConfigs) {
        if (!cfg.input) continue;
        cfg.input.classList.remove("is-invalid");
        cfg.input.removeAttribute("aria-invalid");
        if (cfg.error) cfg.error.textContent = "";
      }
    }

    for (const cfg of fieldConfigs) {
      if (!cfg.input) continue;
      for (const eventName of cfg.events) {
        cfg.input.addEventListener(eventName, () => {
          touched.add(cfg.key);
          if (feedbackEl && feedbackEl.classList.contains("feedback-error")) {
            clearFeedback(feedbackEl);
          } else if (feedbackEl && feedbackEl.classList.contains("feedback-success")) {
            clearFeedback(feedbackEl);
          }
          if (touched.has(cfg.key) || cfg.input.classList.contains("is-invalid")) {
            const result = cfg.validate(cfg.input.value);
            setFieldValidationState(cfg.input, cfg.error, result);
          }
        });
      }
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const rawValues = {};
      for (const cfg of fieldConfigs) {
        touched.add(cfg.key);
        rawValues[cfg.key] = cfg.input ? cfg.input.value : "";
      }

      const validation = validateItemForm(rawValues);
      let firstInvalidInput = null;

      for (const cfg of fieldConfigs) {
        const result = validation.results[cfg.key];
        setFieldValidationState(cfg.input, cfg.error, result);
        if (!result.valid && !firstInvalidInput && cfg.input) {
          firstInvalidInput = cfg.input;
        }
      }

      if (!validation.valid) {
        showFeedback(
          feedbackEl,
          "error",
          "Please fix the highlighted fields before submitting."
        );
        if (firstInvalidInput) {
          firstInvalidInput.focus();
        }
        return;
      }

      const { name, price, category, status } = validation.values;
      form.reset();
      clearAllFieldStates();
      showFeedback(
        feedbackEl,
        "success",
        `Validated "${name}" (${category}, ${formatPrice(price)}, ${status}).`
      );
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        form.reset();
        clearAllFieldStates();
        clearFeedback(feedbackEl);
      });
    }
  }

  function initApp() {
    initThemeToggle();
    initItemForm();
  }

  return {
    THEME_STORAGE_KEY,
    validateName,
    validateCategory,
    validatePrice,
    validatePurchaseDate,
    validateStatus,
    validateDescription,
    validateItemForm,
    formatPrice,
    initApp,
  };
});
