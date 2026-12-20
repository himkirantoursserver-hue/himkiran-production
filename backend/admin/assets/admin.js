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

// Progressive enhancement for every password field, including recovery pages.
function addPasswordToggle(input) {
  if (input.dataset.passwordToggle) return;
  input.dataset.passwordToggle = "true";
  const wrapper = document.createElement("span");
  wrapper.className = "password-control";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "password-toggle";
  button.setAttribute("aria-label", "Show password");
  button.setAttribute("aria-pressed", "false");
  const eye =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="M3 3l18 18"/></svg>';
  button.innerHTML = eye;
  input.before(wrapper);
  wrapper.append(input, button);
  button.addEventListener("click", () => {
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    button.setAttribute(
      "aria-label",
      visible ? "Hide password" : "Show password",
    );
    button.setAttribute("aria-pressed", String(visible));
  });
}
document.querySelectorAll('input[type="password"]').forEach(addPasswordToggle);
