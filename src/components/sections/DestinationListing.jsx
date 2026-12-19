import React, { useEffect, useRef, useState } from "react";
import DestinationCard from "../cards/DestinationCard.jsx";
import PackagePagination from "../PackagePagination.jsx";
import {
  DESTINATIONS_PAGE_SIZE,
  destinationPagePath,
  paginatePackages,
} from "../../../shared/packagePagination.js";

export default function DestinationListing({ title, trips, page = 1, onPage }) {
  const [filter, setFilter] = useState("All");
  const [filteredPage, setFilteredPage] = useState(1);
  const section = useRef(null);
  const categories = [
    "All",
    ...new Set(trips.map((trip) => trip.category).filter(Boolean)),
  ];
  const pagination = paginatePackages(
    trips.filter((trip) => filter === "All" || trip.category === filter),
    filter === "All" ? page : filteredPage,
    DESTINATIONS_PAGE_SIZE,
  );

  useEffect(() => {
    const reset = () => {
      setFilter("All");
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

  function changePage(number) {
    if (filter === "All") onPage(number);
    else setFilteredPage(number);
    section.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView({ block: "start" });
  }

  return (
    <section className="pad" id="destination-list" ref={section} tabIndex={-1}>
      <div className="sectionhead">
        <h2>{title}</h2>
        <div className="filters" role="group" aria-label="Filter destinations">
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
      <div className="destGrid">
        {pagination.items.map((trip) => (
          <DestinationCard key={trip.id} trip={trip} />
        ))}
      </div>
      {!pagination.total && (
        <p>New destinations will appear here when published.</p>
      )}
      <PackagePagination
        pagination={pagination}
        onPage={changePage}
        pageHref={filter === "All" ? destinationPagePath : undefined}
        label="Destination listing pages"
      />
    </section>
  );
}
