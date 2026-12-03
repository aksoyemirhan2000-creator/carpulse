(() => {
  "use strict";

  const KEY = "carpulse-theme";
  const root = document.documentElement;
  const toggleSelector = "[data-theme-toggle], [data-cp-theme-toggle]";
  const allowed = new Set(["light", "dark"]);

  const readPreference = () => {
    try {
      const value = localStorage.getItem(KEY);
      return allowed.has(value) ? value : "system";
    } catch {
      return "system";
    }
  };

  let preference = readPreference();

  const currentTheme = () => {
    if (allowed.has(root.dataset.theme)) return root.dataset.theme;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  };

  const updateButtons = () => {
    const theme = currentTheme();
    document.querySelectorAll(toggleSelector).forEach((button) => {
      const dark = theme === "dark";
      button.setAttribute("aria-label", dark ? "Açık temaya geç" : "Koyu temaya geç");
      button.setAttribute("aria-pressed", String(dark));
      if (button.dataset.themeToggle !== undefined) {
        button.textContent = dark ? "☀" : "◐";
      } else {
        button.textContent = dark ? "☀ Açık tema" : "☾ Koyu tema";
      }
    });
  };

  const apply = (value) => {
    preference = value;
    if (allowed.has(value)) root.dataset.theme = value;
    else delete root.dataset.theme;

    try {
      if (value === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, value);
    } catch {
      // Keep the current page usable when storage is unavailable.
    }
    updateButtons();
  };

  // Respect the existing page button; do not create a duplicate control.
  document.addEventListener("click", (event) => {
    const button = event.target.closest(toggleSelector);
    if (!button) return;
    apply(currentTheme() === "dark" ? "light" : "dark");
  });

  if (preference === "system") delete root.dataset.theme;
  else root.dataset.theme = preference;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateButtons, { once: true });
  } else {
    updateButtons();
  }

  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
    if (preference === "system") {
      delete root.dataset.theme;
      updateButtons();
    }
  });
})();