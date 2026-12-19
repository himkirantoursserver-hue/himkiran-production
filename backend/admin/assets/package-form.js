// backend/admin/assets/package-form.js
// Package form: image uploaders, CKEditor for the description, and the "places" rows.
(function () {
  var form = document.getElementById("packageForm");
  if (!form) return;
  var featured = form.querySelector('[name="featured"]');
  var featuredError = document.getElementById("featured-error");
  if (featured && featuredError) {
    featured.addEventListener("change", function () {
      if (featured.checked && featured.dataset.featuredLimit === "true") {
        featured.checked = false;
        featuredError.textContent = featured.dataset.limitMessage;
        featuredError.hidden = false;
      } else {
        featuredError.hidden = true;
      }
    });
  }
  if (!window.HKAdmin) return;
  window.HKAdmin.bindUploads(form);
  window.HKAdmin.createEditor(form, "longDescription", "packages");

  var list = document.getElementById("places");
  var template = document.getElementById("placeTemplate");
  document.getElementById("addPlace").addEventListener("click", function () {
    list.appendChild(template.content.cloneNode(true));
    var inputs = list.querySelectorAll("input[name=placeName]");
    inputs[inputs.length - 1].focus();
  });
  list.addEventListener("click", function (event) {
    var button = event.target.closest("[data-remove-place]");
    if (button) button.closest(".place-row").remove();
  });
})();
