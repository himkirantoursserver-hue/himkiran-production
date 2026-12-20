import React, { useEffect, useRef, useState } from "react";
import DestinationCard from "../cards/DestinationCard.jsx";
import PackagePagination from "../PackagePagination.jsx";
import { searchPackages } from "../../../shared/packageSearch.js";
import {
  DESTINATIONS_PAGE_SIZE,
  destinationPagePath,
  paginatePackages,
} from "../../../shared/packagePagination.js";

export default function DestinationListing({ title, trips, page = 1, onPage }) {
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const isFiltered = filter !== "All" || Boolean(query.trim());
  const [filteredPage, setFilteredPage] = useState(1);
  const section = useRef(null);
  const categories = [
    "All",
    ...new Set(trips.map((trip) => trip.category).filter(Boolean)),
  ];
  const pagination = paginatePackages(
    searchPackages(trips, filter, query),
    isFiltered ? filteredPage : page,
    DESTINATIONS_PAGE_SIZE,
  );

  useEffect(() => {
    const reset = () => {
      setFilter("All");
      setQuery("");
      setFilteredPage(1);
    };
    window.addEventListener("popstate", reset);
    return () => window.removeEventListener("popstate", reset);
  }, []);

  function changeFilter(category) {
    setFilter(category);
    setFilteredPage(1);
    if (page !== 1) onPage(1);
  }

  function changeQuery(value) {
    setQuery(value);
    setFilteredPage(1);
    if (page !== 1) onPage(1);
  }

  function changePage(number) {
    if (!isFiltered) onPage(number);
    else setFilteredPage(number);
    section.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView({ block: "start" });
  }

  return (
    <section className="pad" id="destination-list" ref={section} tabIndex={-1}>
      <div className="sectionhead destination-search-heading">
        <h2>{title}</h2>
        <div className="destination-tools">
          <div
            className="destination-search"
            role="search"
            aria-label="Search destinations"
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 5 5" />
            </svg>
            <input
              type="search"
              aria-label="Search destinations"
              placeholder="Search destinations..."
              value={query}
              onChange={(e) => changeQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => changeQuery("")}
              >
                ×
              </button>
            )}
          </div>
          <div
            className="filters"
            role="group"
            aria-label="Filter destinations"
          >
            {categories.map((category) => (
              <button
                key={category}
                aria-pressed={category === filter}
                onClick={() => changeFilter(category)}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </div>
      {isFiltered && (
        <p className="destination-result-count" role="status">
          {pagination.total}{" "}
          {pagination.total === 1 ? "destination" : "destinations"} found
        </p>
      )}
      <div className="destGrid">
        {pagination.items.map((trip) => (
          <DestinationCard key={trip.id} trip={trip} />
        ))}
      </div>
      {!pagination.total && (
        <p>
          {isFiltered
            ? "No destinations match your search."
            : "New destinations will appear here when published."}
        </p>
      )}
      <PackagePagination
        pagination={pagination}
        onPage={changePage}
        pageHref={!isFiltered ? destinationPagePath : undefined}
        label="Destination listing pages"
      />
    </section>
  );
}
