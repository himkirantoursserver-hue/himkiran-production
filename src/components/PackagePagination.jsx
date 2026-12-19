import React from "react";
import { paginationNumbers } from "../../shared/packagePagination.js";

export default function PackagePagination({
  pagination,
  onPage,
  pageHref,
  label,
}) {
  const { page, pageCount, start, end, total } = pagination;
  if (pageCount <= 1) return null;

  const controls = (number, text, ariaLabel) => {
    if (number < 1 || number > pageCount)
      return (
        <button
          type="button"
          className="pagination-control"
          disabled
          aria-label={ariaLabel}
        >
          {text}
        </button>
      );
    if (number === page && !ariaLabel)
      return (
        <span
          className="pagination-control pagination-current"
          aria-current="page"
        >
          {text}
        </span>
      );
    if (pageHref)
      return (
        <a
          className="pagination-control"
          href={pageHref(number)}
          aria-label={ariaLabel || `Page ${number}`}
          onClick={(event) => {
            if (
              event.button !== 0 ||
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            onPage(number);
          }}
        >
          {text}
        </a>
      );
    return (
      <button
        type="button"
        className="pagination-control"
        aria-label={ariaLabel || `Page ${number}`}
        onClick={() => onPage(number)}
      >
        {text}
      </button>
    );
  };

  return (
    <div className="package-pagination">
      <p role="status" aria-live="polite">
        Showing {start}–{end} of {total} destinations
      </p>
      <div className="pagination-controls" role="navigation" aria-label={label}>
        {controls(page - 1, "‹", "Previous page")}
        {paginationNumbers(page, pageCount).map((number) => (
          <React.Fragment key={number}>
            {typeof number === "string" ? (
              <span className="pagination-gap" aria-hidden="true">
                …
              </span>
            ) : (
              controls(number, number)
            )}
          </React.Fragment>
        ))}
        {controls(page + 1, "›", "Next page")}
      </div>
    </div>
  );
}
