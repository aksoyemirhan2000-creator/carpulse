(function () {
  "use strict";
  const KEY = "carpulse-theme";
  const root = document.documentElement;
  function apply(theme) {
    if (theme === "light" || theme === "dark") root.dataset.theme = theme;
    else delete root.dataset.theme;
    const button = document.querySelector("[data-theme-toggle]");
    if (button) {
      const active = root.dataset.theme || "system";
      button.setAttribute("aria-label", active === "dark" ? "Açık temaya geç" : "Koyu temaya geç");
      button.setAttribute("aria-pressed", String(active === "dark"));
      button.textContent = active === "dark" ? "☀" : "◐";
    }
  }
  let saved = "system";
  try { saved = localStorage.getItem(KEY) || "system"; } catch (_) {}
  apply(saved);
  document.addEventListener("click", function (event) {
    const button = event.target.closest("[data-theme-toggle]");
    if (!button) return;
    const next = (root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch (_) {}
    apply(next);
  });
  if (window.matchMedia) {
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener?.("change", function () {
      let choice = "system";
      try { choice = localStorage.getItem(KEY) || "system"; } catch (_) {}
      if (choice === "system") apply("system");
    });
  }
  document.addEventListener("DOMContentLoaded", function () {
    if (!document.querySelector("[data-theme-toggle]")) return;
    apply(saved);
  });
})();