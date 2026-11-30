/* Runs in <head> before first paint so the saved theme and sidebar state never flash. */
(function () {
  var DEFAULT_THEME = "light"; // "light", "dark" or "system"
  var root = document.documentElement;
  root.classList.add("js");
  try {
    var theme = localStorage.getItem("fw-theme");
    if (!theme || theme === "system") {
      theme = (theme === "system" || DEFAULT_THEME === "system")
        ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
        : DEFAULT_THEME;
    }
    root.classList.toggle("dark", theme === "dark");
    if (localStorage.getItem("fw-sidebar") === "collapsed") root.classList.add("sb-collapsed");
  } catch (e) {
    /* Storage blocked (private mode, sandboxed iframe): keep the defaults. */
  }
})();
