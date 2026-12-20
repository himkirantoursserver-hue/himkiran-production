import { actionIcon } from "./actionIcons.js";
export const ENQUIRY_STATUSES = Object.freeze({
  new: "New Enquiry",
  connected: "Connected",
  not_connected: "Not Connected",
  follow_up: "Follow-up",
  interested: "Interested",
  quotation_shared: "Quotation Shared",
  awaiting_confirmation: "Awaiting Confirmation",
  booking_confirmed: "Booking Confirmed",
  not_interested: "Not Interested",
  cancelled: "Cancelled",
  invalid: "Invalid Enquiry",
  closed: "Closed (legacy)",
});
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
const statusOf = (value) =>
  value === "contacted"
    ? "connected"
    : Object.hasOwn(ENQUIRY_STATUSES, value)
      ? value
      : "new";
const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
};
const dateKey = (value) => {
  const d = new Date(value);
  return Number.isFinite(d.getTime())
    ? new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(d)
    : "";
};
const dateTime = (value) => {
  const d = new Date(value);
  return Number.isFinite(d.getTime())
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(d)
    : "—";
};
const options = (selected) =>
  Object.entries(ENQUIRY_STATUSES)
    .map(
      ([key, label]) =>
        '<option value="' +
        key +
        '"' +
        (key === selected ? " selected" : "") +
        ">" +
        esc(label) +
        "</option>",
    )
    .join("");
const formatStatus = (value) => ENQUIRY_STATUSES[statusOf(value)];
const pageSize = 20;
const route = "/admin/content/enquiries";

export function filterEnquiries(rows, params = new URLSearchParams()) {
  const q = (params.get("q") || "").trim().slice(0, 200);
  const status = Object.hasOwn(ENQUIRY_STATUSES, params.get("status"))
    ? params.get("status")
    : "";
  const from = validDate(params.get("from") || "") ? params.get("from") : "";
  const to = validDate(params.get("to") || "") ? params.get("to") : "";
  const matching = rows
    .filter((e) => {
      const date = dateKey(e.createdAt);
      const words = [e.name, e.phone, e.email, e.packageName]
        .map((v) => String(v ?? "").toLowerCase())
        .join(" ");
      return (
        (!q || words.includes(q.toLowerCase())) &&
        (!status || statusOf(e.status) === status) &&
        (!from || date >= from) &&
        (!to || (date && date <= to))
      );
    })
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
    );
  const pages = Math.max(1, Math.ceil(matching.length / pageSize));
  const page = Math.min(
    pages,
    Math.max(1, parseInt(params.get("page"), 10) || 1),
  );
  return {
    q,
    status,
    from,
    to,
    page,
    pages,
    total: matching.length,
    rows: matching.slice((page - 1) * pageSize, page * pageSize),
  };
}
const pageHref = (filter, page) =>
  route +
  "?" +
  new URLSearchParams({
    q: filter.q,
    status: filter.status,
    from: filter.from,
    to: filter.to,
    page: String(page),
  });
function contactLinks(phone) {
  const raw = String(phone || "").trim();
  if (!/^\+?[\d ()-]{7,24}$/.test(raw)) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return "";
  const international =
    digits.length === 10 && !raw.startsWith("+") ? "91" + digits : digits;
  const tel = raw.startsWith("+") ? "+" + digits : digits;
  return (
    '<a class="icon-action" aria-label="Call customer" title="Call customer" href="tel:' +
    tel +
    '">' +
    actionIcon("call") +
    '</a><a class="icon-action whatsapp-action" aria-label="WhatsApp customer" title="WhatsApp customer" target="_blank" rel="noopener noreferrer" href="https://wa.me/' +
    international +
    '">' +
    actionIcon("whatsapp") +
    "</a>"
  );
}
export function enquiryTable(rows, base, params) {
  const f = filterEnquiries(rows, params);
  const records = f.rows
    .map((e) => {
      const history = Array.isArray(e.history) ? e.history : [];
      const latest =
        e.latestRemark ||
        [...history].reverse().find((v) => v.remark)?.remark ||
        "";
      const historyHtml = history.length
        ? '<ol class="history">' +
          [...history]
            .reverse()
            .map(
              (v) =>
                "<li><strong>" +
                esc(formatStatus(v.status)) +
                "</strong><small> · " +
                esc(dateTime(v.at)) +
                " · " +
                esc(v.by) +
                "</small><p>" +
                esc(v.remark || "Status updated") +
                "</p>" +
                (v.followUpDate
                  ? "<small>Follow-up: " + esc(v.followUpDate) + "</small>"
                  : "") +
                "</li>",
            )
            .join("") +
          "</ol>"
        : '<p class="muted">No updates yet.</p>';
      return (
        "<tr><td>" +
        esc(dateTime(e.createdAt)) +
        "</td><td>" +
        esc(e.name) +
        "</td><td>" +
        esc(e.phone) +
        "</td><td>" +
        esc(e.email) +
        "</td><td>" +
        esc(e.packageName) +
        "</td><td>" +
        esc(e.travelDate) +
        "</td><td>" +
        esc(e.size) +
        '</td><td><span class="badge ' +
        (["connected", "booking_confirmed"].includes(statusOf(e.status))
          ? "badge-ok"
          : "badge-draft") +
        '">' +
        esc(formatStatus(e.status)) +
        "</span></td><td>" +
        esc(latest || "—") +
        '<br><small class="muted">Follow-up: ' +
        esc(e.followUpDate || "—") +
        '</small></td><td><div class="enquiry-actions">' +
        contactLinks(e.phone) +
        '<details><summary class="icon-action" title="Edit / History" aria-label="Edit / History">' +
        actionIcon("edit") +
        '</summary><form method="post" class="form" action="' +
        esc(pageHref(f, f.page)) +
        '"><input type="hidden" name="_csrf" value="' +
        esc(base.csrf) +
        '"><input type="hidden" name="id" value="' +
        esc(e.id) +
        '"><label>Status<select name="status">' +
        options(statusOf(e.status)) +
        "</select></label>" +
        '<label>Conversation remarks<textarea name="remark" rows="3" maxlength="2000" placeholder="Add a new remark"></textarea></label>' +
        '<label>Next follow-up date<input type="date" name="followUpDate" value="' +
        esc(e.followUpDate || "") +
        '"></label><button type="submit" class="btn btn-small">Save update</button></form><h3>Conversation history</h3>' +
        historyHtml +
        "</details></div></td></tr>"
      );
    })
    .join("");
  return (
    '<form class="panel form enquiry-filters" method="get" action="' +
    route +
    '">' +
    '<label>Search<input type="text" name="q" value="' +
    esc(f.q) +
    '" placeholder="Name, phone, email, package"></label>' +
    '<label>Status<select name="status"><option value="">All statuses</option>' +
    options(f.status) +
    "</select></label>" +
    '<label>Enquiry from<input type="date" name="from" value="' +
    esc(f.from) +
    '"></label>' +
    '<label>Enquiry to<input type="date" name="to" value="' +
    esc(f.to) +
    '"></label>' +
    '<div><button class="btn">Filter</button> <a href="' +
    route +
    '">Clear</a></div></form>' +
    '<p class="muted">' +
    f.total +
    ' enquiries · Dates shown in IST</p><div class="table-wrap"><table class="enquiry-table"><thead><tr>' +
    [
      "Enquiry date",
      "Customer",
      "Phone",
      "Email",
      "Tour package",
      "Travel date",
      "Travellers",
      "Status",
      "Latest remarks",
      "Actions",
    ]
      .map((h) => '<th scope="col">' + h + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    (records || '<tr><td colspan="10">No enquiries found.</td></tr>') +
    "</tbody></table></div>" +
    '<nav class="enquiry-pager" aria-label="Enquiry pages">' +
    (f.page > 1
      ? '<a class="btn btn-light btn-small" href="' +
        esc(pageHref(f, f.page - 1)) +
        '">Previous</a>'
      : "") +
    "<span>Page " +
    f.page +
    " of " +
    f.pages +
    "</span>" +
    (f.page < f.pages
      ? '<a class="btn btn-light btn-small" href="' +
        esc(pageHref(f, f.page + 1)) +
        '">Next</a>'
      : "") +
    "</nav>"
  );
}

export async function saveEnquiry(repos, form, user) {
  const id = typeof form.id === "string" ? form.id : "";
  const status = typeof form.status === "string" ? form.status : "";
  const remark = typeof form.remark === "string" ? form.remark.trim() : "";
  const followUpDate =
    typeof form.followUpDate === "string" ? form.followUpDate : "";
  if (
    !id ||
    !Object.hasOwn(ENQUIRY_STATUSES, status) ||
    remark.length > 2000 ||
    (followUpDate && !validDate(followUpDate))
  )
    throw new Error("Invalid enquiry, status, remark or follow-up date.");
  if (!user?.id) throw new Error("Admin session required.");
  const at = new Date().toISOString();
  const event = {
    status,
    remark,
    followUpDate,
    at,
    by: String(user.name || user.email || "Administrator"),
    byId: user.id,
  };
  const update = {
    status,
    followUpDate,
    updatedAt: at,
    ...(remark ? { latestRemark: remark } : {}),
  };
  if (!(await repos.content.updateEnquiry(id, update, event)))
    throw new Error("Enquiry not found.");
}
