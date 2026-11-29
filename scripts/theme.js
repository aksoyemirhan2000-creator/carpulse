(() => {
  const KEY = "carpulse-theme";
  const root = document.documentElement;
  const allowed = new Set(["light", "dark"]);
  const stored = (() => {
    try { return localStorage.getItem(KEY); } catch { return null; }
  })();
  if (allowed.has(stored)) root.dataset.theme = stored;
  else delete root.dataset.theme;

  const current = () => {
    if (allowed.has(root.dataset.theme)) return root.dataset.theme;
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  };
  const updateButton = (button) => {
    const theme = current();
    button.setAttribute("aria-label", theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç");
    button.setAttribute("aria-pressed", String(theme === "dark"));
    button.textContent = theme === "dark" ? "☀ Açık tema" : "☾ Koyu tema";
  };
  const apply = (theme) => {
    if (!allowed.has(theme)) return;
    root.dataset.theme = theme;
    try { localStorage.setItem(KEY, theme); } catch { /* Private browsing: session-only preference. */ }
    document.querySelectorAll("[data-cp-theme-toggle]").forEach(updateButton);
  };
  const mount = () => {
    const actions = document.querySelector(".actions");
    if (!actions || document.querySelector("[data-cp-theme-toggle]")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cp-theme-toggle";
    button.dataset.cpThemeToggle = "";
    button.addEventListener("click", () => apply(current() === "dark" ? "light" : "dark"));
    actions.append(button);
    updateButton(button);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
    if (!allowed.has(stored) && !localStorage.getItem(KEY)) {
      delete root.dataset.theme;
      document.querySelectorAll("[data-cp-theme-toggle]").forEach(updateButton);
    }
  });
})();