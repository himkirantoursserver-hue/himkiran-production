// backend/admin/assets/editor-common.js
// Shared by the blog and package forms: ImageKit uploads + CKEditor 5.
window.HKAdmin = (function () {
  async function upload(file, folder, csrf) {
    var response = await fetch(
      "/admin/upload?folder=" + encodeURIComponent(folder),
      {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "X-CSRF-Token": csrf,
          "X-File-Name": encodeURIComponent(file.name),
          "Content-Type": "application/octet-stream",
        },
        body: file,
      },
    );
    var data = await response.json().catch(function () {
      return {};
    });
    if (!response.ok || !data.url)
      throw new Error(data.error || "Upload failed.");
    return data.url;
  }

  // <input type="file" data-upload-for="fieldId" data-folder="packages"> fills the text field with the uploaded URL.
  function bindUploads(form) {
    var csrf = form.dataset.csrf;
    form
      .querySelectorAll("input[type=file][data-upload-for]")
      .forEach(function (input) {
        input.addEventListener("change", async function () {
          var file = input.files && input.files[0];
          if (!file) return;
          var target = document.getElementById(input.dataset.uploadFor);
          var status = input.parentElement.querySelector(
            "[data-upload-status]",
          );
          status.textContent = "Uploading...";
          try {
            target.value = await upload(
              file,
              input.dataset.folder || "blogs",
              csrf,
            );
            status.textContent = "Uploaded.";
          } catch (error) {
            status.textContent = error.message;
          }
        });
      });
  }

  function createEditor(form, textareaId, folder) {
    if (!window.ClassicEditor) return Promise.resolve(null);
    var csrf = form.dataset.csrf;

    // Lets CKEditor upload pasted/dropped/inserted images to ImageKit.
    function ImageKitUploadAdapter(editor) {
      editor.plugins.get("FileRepository").createUploadAdapter = function (
        loader,
      ) {
        return {
          upload: function () {
            return loader.file.then(function (file) {
              return upload(file, folder, csrf).then(function (url) {
                return { default: url };
              });
            });
          },
          abort: function () {},
        };
      };
    }

    return window.ClassicEditor.create(document.getElementById(textareaId), {
      licenseKey: "GPL",
      extraPlugins: [ImageKitUploadAdapter],
      removePlugins: [
        "MediaEmbed",
        "EasyImage",
        "CKBox",
        "CKFinder",
        "CloudServices",
      ],
      toolbar: [
        "undo",
        "redo",
        "|",
        "heading",
        "|",
        "bold",
        "italic",
        "link",
        "|",
        "bulletedList",
        "numberedList",
        "outdent",
        "indent",
        "|",
        "uploadImage",
        "blockQuote",
        "insertTable",
      ],
    })
      .then(function (editor) {
        form.addEventListener("submit", function () {
          editor.updateSourceElement();
        });
        return editor;
      })
      .catch(function (error) {
        console.error(error);
        alert("The editor could not be loaded. Please refresh the page.");
      });
  }

  return {
    upload: upload,
    bindUploads: bindUploads,
    createEditor: createEditor,
  };
})();
