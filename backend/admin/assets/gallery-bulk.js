// Multi-image gallery workflow. Image bytes travel individually through the existing upload route.
(() => {
  const form = document.getElementById("gallery-bulk");
  if (!form) return;
  const pkg = document.getElementById("gallery-package");
  const input = document.getElementById("gallery-files");
  const drop = document.getElementById("gallery-drop");
  const list = document.getElementById("gallery-batch-list");
  const notice = document.getElementById("gallery-notice");
  const save = document.getElementById("gallery-save");
  const slots = JSON.parse(form.dataset.slots || "[]");
  const rows = [];
  const max = 20;
  let uploading = false, saving = false;
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, cls) => {
    const node = el("button", cls, text); node.type = "button"; return node;
  };
  function field(label, control) {
    const wrapper = el("label", "", label);
    wrapper.append(control);
    return wrapper;
  }
  function update() {
    const unsaved = rows.filter(r => r.state !== "saved");
    pkg.disabled = rows.length > 0 || saving;
    input.disabled = !pkg.value || saving || rows.length >= max;
    save.disabled = saving || !unsaved.length || unsaved.some(r => r.state !== "ready" || !r.caption.value.trim() || !r.alt.value.trim());
    save.textContent = saving ? "Saving…" : "Save All " + unsaved.length + " Images";
    for (const row of rows) {
      const locked = saving || row.state === "saved";
      row.mapping.disabled = locked;
      row.caption.disabled = locked;
      row.alt.disabled = locked;
      row.retry.hidden = row.state !== "failed";
      row.retry.disabled = saving;
      row.remove.disabled = locked || row.state === "uploading";
      for (const option of row.mapping.options) {
        if (!option.value) continue;
        option.disabled = rows.some(other => other !== row && other.mapping.value === option.value);
      }
    }
  }
  function suggest(row) {
    const slot = slots.find(s => s.id === row.mapping.value && s.packageId === pkg.value);
    const filename = row.file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
    const suggested = (filename || pkg.selectedOptions[0].textContent).slice(0, 300);
    row.caption.value = slot?.caption || suggested;
    row.alt.value = slot?.alt || (suggested + " – " + pkg.selectedOptions[0].textContent).slice(0, 300);
    row.preview.alt = row.alt.value;
  }
  function makeRow(file) {
    const card = el("article", "gallery-batch-card");
    const preview = el("img", "gallery-batch-preview");
    const objectUrl = URL.createObjectURL(file);
    preview.src = objectUrl;
    const details = el("div", "gallery-batch-details");
    const mapping = el("select");
    mapping.append(new Option("New gallery entry", ""));
    for (const slot of slots.filter(s => s.packageId === pkg.value))
      mapping.append(new Option("Fill: " + (slot.caption || slot.id), slot.id));
    const free = slots.find(s => s.packageId === pkg.value && !rows.some(r => r.mapping.value === s.id));
    mapping.value = free?.id || "";
    const caption = el("input"), alt = el("input");
    caption.maxLength = alt.maxLength = 300;
    caption.required = alt.required = true;
    const status = el("span", "muted", "Waiting to upload");
    status.setAttribute("role", "status");
    const retry = button("Retry upload", "btn btn-small btn-light");
    const remove = button("Remove", "btn btn-small btn-danger");
    const actions = el("div", "form-actions");
    actions.append(retry, remove);
    details.append(el("strong", "", file.name), field("Gallery slot", mapping), field("Caption", caption), field("ALT text", alt), status, actions);
    card.append(preview, details);
    const row = { clientId: crypto.randomUUID(), file, objectUrl, card, preview, mapping, caption, alt, status, retry, remove, state: "queued", url: "" };
    suggest(row);
    mapping.addEventListener("change", () => { suggest(row); update(); });
    caption.addEventListener("input", update);
    alt.addEventListener("input", () => { preview.alt = alt.value; update(); });
    retry.addEventListener("click", () => {
      if (saving || row.state !== "failed") return;
      row.state = "queued"; status.textContent = "Waiting to upload"; update(); drain();
    });
    remove.addEventListener("click", () => {
      if (saving || row.state === "uploading" || row.state === "saved") return;
      rows.splice(rows.indexOf(row), 1);
      URL.revokeObjectURL(row.objectUrl);
      card.remove(); update();
    });
    rows.push(row); list.append(card);
  }
  function upload(row) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/admin/upload?folder=gallery");
      xhr.setRequestHeader("X-CSRF-Token", form.dataset.csrf);
      xhr.setRequestHeader("X-File-Name", encodeURIComponent(row.file.name));
      xhr.setRequestHeader("Content-Type", "application/octet-stream");
      xhr.timeout = 120000;
      xhr.upload.onprogress = (event) => {
        row.status.textContent = event.lengthComputable
          ? "Uploading " + Math.round(event.loaded / event.total * 100) + "%" : "Uploading…";
      };
      xhr.onload = () => {
        let result;
        try { result = JSON.parse(xhr.responseText); } catch { result = {}; }
        if (xhr.status >= 200 && xhr.status < 300 && result.url) resolve(result.url);
        else reject(new Error(result.error || "Upload failed. Retry."));
      };
      xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new Error("Connection interrupted. Retry upload."));
      xhr.send(row.file);
    });
  }
  async function drain() {
    if (uploading) return;
    uploading = true;
    try {
      let row;
      while ((row = rows.find(r => r.state === "queued"))) {
        row.state = "uploading"; row.status.textContent = "Uploading…"; update();
        try {
          row.url = await upload(row);
          row.state = "ready"; row.status.textContent = "Uploaded · ready to save";
        } catch (error) {
          row.state = "failed"; row.status.textContent = error.message;
        }
        update();
      }
    } finally { uploading = false; update(); }
  }
  function addFiles(files) {
    if (!pkg.value || saving) { notice.textContent = "Select a package first."; return; }
    const rejected = [];
    for (const file of files) {
      if (rows.length >= max) { rejected.push("Batch limit reached."); break; }
      if (file.size < 1 || file.size > 5 * 1024 * 1024 || !/\.(jpe?g|png|gif|webp)$/i.test(file.name) && !/^image\/(jpeg|png|gif|webp)$/.test(file.type)) {
        rejected.push(file.name + ": unsupported image or exceeds 5 MB."); continue;
      }
      if (rows.some(r => r.file.name === file.name && r.file.size === file.size && r.file.lastModified === file.lastModified)) {
        rejected.push(file.name + ": already selected."); continue;
      }
      makeRow(file);
    }
    notice.textContent = rejected.join(" ") || "Confirm slot, caption and ALT text for each image.";
    input.value = ""; update(); drain();
  }
  pkg.addEventListener("change", update);
  input.addEventListener("change", () => addFiles(Array.from(input.files)));
  for (const event of ["dragenter", "dragover", "dragleave", "drop"]) {
    drop.addEventListener(event, e => {
      e.preventDefault();
      drop.classList.toggle("drag-active", event === "dragenter" || event === "dragover");
      if (event === "drop") addFiles(Array.from(e.dataTransfer.files));
    });
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (save.disabled) return;
    const active = rows.filter(r => r.state !== "saved");
    const slotIds = active.map(r => r.mapping.value).filter(Boolean);
    if (new Set(slotIds).size !== slotIds.length) { notice.textContent = "Choose a different slot for each image."; return; }
    const payload = { packageId: pkg.value, entries: active.map(r => ({
      clientId: r.clientId, slotId: r.mapping.value, image: r.url, caption: r.caption.value, alt: r.alt.value,
    })) };
    saving = true; update();
    try {
      const response = await fetch("/admin/gallery/bulk", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": form.dataset.csrf }, body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !Array.isArray(result.results)) throw new Error(result.error || "Save failed. Retry without re-uploading.");
      for (const item of result.results) {
        const row = active.find(r => r.clientId === item.clientId);
        if (!row) continue;
        if (item.ok) {
          row.state = "saved"; row.status.textContent = "Saved";
        } else row.status.textContent = item.error;
      }
      const done = rows.filter(r => r.state === "saved").length;
      notice.textContent = done + " of " + rows.length + " images saved." +
        (done < rows.length ? " Review failed rows and retry Save All." : " Return to Gallery or start another batch.") +
        (result.publishOk === false ? " Database saved, but website refresh failed. Use Refresh website." : "");
    } catch (error) { notice.textContent = error.message; }
    finally { saving = false; update(); }
  });
  window.addEventListener("beforeunload", event => {
    if (rows.some(r => r.state !== "saved")) { event.preventDefault(); event.returnValue = ""; }
  });
  update();
})();
