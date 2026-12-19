import React from "react";
import { tripUrl, enquiryUrl } from "../../content.js";

export default function DestinationCard({ trip }) {
  const tags = [
    trip.category,
    trip.region,
    trip.departure && "From " + trip.departure,
  ].filter(Boolean);
  return (
    <article className="destCard" id={trip.slug} tabIndex={-1}>
      <img
        width="880"
        height="580"
        loading="lazy"
        src={trip.cover}
        alt={trip.imageAlt}
      />
      <div className="destBody">
        <h3>{trip.name}</h3>
        <p>{trip.description}</p>
        <ul className="destTags">
          {tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
        <div className="destActions">
          <a
            className="button"
            href={tripUrl(trip)}
            aria-label={"View details for " + trip.name}
          >
            View details
          </a>
          <a
            className="textlink"
            href={enquiryUrl(trip)}
            aria-label={"Enquire about " + trip.name}
          >
            Enquire now
          </a>
        </div>
      </div>
    </article>
  );
}
