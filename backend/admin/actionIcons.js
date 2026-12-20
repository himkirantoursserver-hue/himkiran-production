const paths = {
  edit: '<path d="m16 3 5 5M4 20l4-1 13-13-4-4L4 15Z"/>',
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.7 19.7 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.7 19.7 0 0 1 2.1 4.2 2 2 0 0 1 4 2h3a2 2 0 0 1 2 1.7l.7 3.2a2 2 0 0 1-.5 2.1L8 10.3a16 16 0 0 0 5.7 5.7l1.3-1.2a2 2 0 0 1 2.1-.5l3.2.7a2 2 0 0 1 1.7 1.9Z"/>',
  whatsapp:
    '<path d="M20.5 4.5a10 10 0 0 0-16 11.8L3 21l4.8-1.4A10 10 0 0 0 20.5 4.5Z"/><path d="M8 7.5c-2.4 2.5 3.9 8.8 6.5 8l1.8-1.5-3-1.6-1 1c-1.5-.7-2.7-1.9-3.3-3.3l1-1-1.5-2.5Z"/>',
};
export function actionIcon(name) {
  return (
    '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    paths[name] +
    "</svg>"
  );
}
