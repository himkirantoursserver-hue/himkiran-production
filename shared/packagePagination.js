export const HOME_PAGE_SIZE = 4;
export const DESTINATIONS_PAGE_SIZE = 12;

export function paginatePackages(items, page, pageSize) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(
    pageCount,
    Math.max(1, Number.isInteger(page) ? page : 1),
  );
  const offset = (current - 1) * pageSize;
  return {
    page: current,
    pageCount,
    total: items.length,
    start: items.length ? offset + 1 : 0,
    end: Math.min(offset + pageSize, items.length),
    items: items.slice(offset, offset + pageSize),
  };
}

export function destinationPagePath(page) {
  return page === 1 ? "/destinations/" : `/destinations/page/${page}/`;
}

export function destinationPagePaths(count) {
  const pages = Math.max(1, Math.ceil(count / DESTINATIONS_PAGE_SIZE));
  return Array.from({ length: pages }, (_, i) => destinationPagePath(i + 1));
}

export function paginationNumbers(current, count) {
  const visible = Array.from(
    new Set([1, current - 1, current, current + 1, count]),
  )
    .filter((n) => n >= 1 && n <= count)
    .sort((a, b) => a - b);
  const result = [];
  for (const n of visible) {
    if (result.length && n - result[result.length - 1] > 1)
      result.push(n - result[result.length - 1] === 2 ? n - 1 : "gap-" + n);
    result.push(n);
  }
  return result;
}
