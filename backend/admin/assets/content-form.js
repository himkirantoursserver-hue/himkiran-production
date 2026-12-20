document.querySelectorAll("form[data-csrf]").forEach((form) => {
  window.HKAdmin.bindUploads(form);
  const editor = form.querySelector("textarea[data-rich-editor]");
  if (editor) window.HKAdmin.createEditor(form, editor.id, "pages");
});
