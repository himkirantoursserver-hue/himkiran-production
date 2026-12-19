// backend/admin/assets/admin.js
// Confirm dialogs and "busy" buttons (inline scripts are blocked by the admin CSP).
document.addEventListener("submit", (event) => {
  const form = event.target;
  const message = form.dataset && form.dataset.confirm;
  if (message && !window.confirm(message)) {
    event.preventDefault();
    return;
  }
  const busy = form.dataset && form.dataset.busy;
  const button = event.submitter || form.querySelector("button[type=submit]");
  if (busy && button) {
    // Disable on the next tick so the form still submits.
    setTimeout(function () {
      button.disabled = true;
      button.textContent = busy;
    }, 0);
  }
});

// Sidebar menu on narrow screens.
const toggler = document.querySelector(".sidebar-toggle");
const closer = document.querySelector(".sidebar-close");
if (toggler) {
  const setOpen = (open) => {
    document.body.classList.toggle("nav-open", open);
    toggler.setAttribute("aria-expanded", String(open));
    if (open) closer?.focus();
    else toggler.focus();
  };
  toggler.addEventListener("click", () =>
    setOpen(!document.body.classList.contains("nav-open")),
  );
  closer?.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("nav-open"))
      setOpen(false);
  });
}
// The selected content status determines what the save action will do.
for (const control of document.querySelectorAll('select[name="status"]')) {
  const button = control.form?.querySelector("[data-status-submit]");
  if (!button) continue;
  const sync = () => {
    button.textContent =
      control.value === "published" ? "Save & publish" : "Save as draft";
  };
  control.addEventListener("change", sync);
  sync();
}
