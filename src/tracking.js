export function event(name, fields = {}) {
  (window.dataLayer = window.dataLayer || []).push({ event: name, ...fields });
}
