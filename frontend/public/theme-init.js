// Applies the saved (or system) dark theme before React renders, so the page never flashes light.
// Loaded as a blocking file rather than an inline script so the Content-Security-Policy can
// forbid inline scripts.
(function () {
  const stored = localStorage.getItem("budget-tracker-theme");
  const dark =
    stored === "dark" ||
    (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches);
  if (dark) document.documentElement.classList.add("dark");
})();
