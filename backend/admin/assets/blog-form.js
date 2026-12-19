// backend/admin/assets/blog-form.js
// Blog form: featured-image uploader + CKEditor (see editor-common.js).
(function () {
  var form = document.getElementById("blogForm");
  if (!form || !window.HKAdmin) return;
  window.HKAdmin.bindUploads(form);
  window.HKAdmin.createEditor(form, "content", "blogs");
})();
