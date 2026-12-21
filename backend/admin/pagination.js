import { paginatePackages, paginationNumbers } from "../../shared/packagePagination.js";

export const ADMIN_PAGE_SIZE = 10;

export function requestedPage(query) {
  const value = Number(query?.get("page"));
  return Number.isSafeInteger(value) && value > 0 ? value : 1;
}

export function adminPage(items, query) {
  return paginatePackages(items, requestedPage(query), ADMIN_PAGE_SIZE);
}

// Only append a validated number; callers supply fixed internal paths.
export function withPage(path, page) {
  const value = typeof page === "number" ? page : requestedPage(page);
  return value > 1 && Number.isSafeInteger(value)
    ? path + (path.includes("?") ? "&" : "?") + "page=" + value
    : path;
}

const escapeHref = (value) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function adminPager(p, route, filters = {}) {
  const href = (n) => escapeHref(route + "?" + new URLSearchParams({ ...filters, page: String(n) }));
  const link = (n, label) => '<a class="btn btn-light btn-small" href="' + href(n) + '">' + label + "</a>";
  return '<div class="admin-pager"><span class="muted">Showing ' + p.start + "–" + p.end + " of " + p.total +
    ' entries</span>' + (p.pageCount > 1
      ? '<nav class="admin-page-links" aria-label="Pagination">' +
        (p.page > 1 ? link(p.page - 1, "Previous") : "") +
        paginationNumbers(p.page, p.pageCount).map(n => typeof n !== "number" ? '<span aria-hidden="true">…</span>' :
          n === p.page ? '<span class="btn btn-small" aria-current="page">' + n + '</span>' : link(n, n)).join("") +
        (p.page < p.pageCount ? link(p.page + 1, "Next") : "") + '</nav>' : "") + '</div>';
}
