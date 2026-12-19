document
  .querySelectorAll("form[data-csrf]")
  .forEach((form) => window.HKAdmin.bindUploads(form));
