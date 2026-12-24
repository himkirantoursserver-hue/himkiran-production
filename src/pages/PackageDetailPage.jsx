// src/pages/PackageDetailPage.jsx
import React from "react";
import { enquiryUrl, useSite, tripUrl } from "../content.js";
import { event } from "../tracking.js";
import "./PackageDetailPage.css";
import RelatedContentSliders from "../components/sections/RelatedContentSliders.jsx";

export default function PackageDetailPage({ trip }) {
  const { settings } = useSite();
  const title = trip.title || trip.name;
  const phone = String(settings.whatsapp || "")
    .trim()
    .replace(/[\s()+-]/g, "");
  const hasWhatsApp = /^[1-9]\d{7,14}$/.test(phone);
  const packageLink = new URL(tripUrl(trip), settings.siteUrl).href;

  const message = [
    `Hello ${settings.brand},`,
    "",
    `I’m interested in ${title}. Could you please share the available dates, pricing and what’s included in this package?`,
    "",
    `Package details: ${packageLink}`,
  ].join("\n");
  const href = hasWhatsApp
    ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
    : enquiryUrl(trip);
  // Text written in the admin editor is HTML (string); older data is an array of paragraphs.
  const richText =
    typeof trip.longDescription === "string" ? trip.longDescription : "";
  const paragraphs = richText
    ? []
    : [].concat(trip.longDescription || []).filter(Boolean);
  const places = trip.nearbyPlaces || [];
  const facts = [
    ["Journey type", trip.category],
    ["Region", trip.region],
    ["Departure", trip.departure],
    ["Duration", trip.duration],
    ["Price", trip.price],
  ].filter(([, value]) => value !== "" && value != null);
  return (
    <article className="hk-package">
      <header className="hk-package-hero">
        {(trip.banner || trip.cover || trip.mobileBanner) && (
          <picture className="hk-package-scenic">
            {trip.mobileBanner && (
              <source media="(max-width: 640px)" srcSet={trip.mobileBanner} />
            )}
            <img
              src={trip.banner || trip.cover || trip.mobileBanner}
              alt={trip.imageAlt || ""}
              fetchPriority="high"
            />
          </picture>
        )}
        <div className="hk-package-heading">
          <nav aria-label="Breadcrumb">
            <a href="/">Home</a> / <a href="/destinations/">Destinations</a>
          </nav>
          <h1>{title}</h1>
          <p>{trip.description}</p>
        </div>
      </header>
      <div className="hk-package-body">
        <div>
          {(richText || paragraphs.length > 0) && (
            <section>
              <h2>About {trip.name || title}</h2>
              {richText ? (
                <div
                  className="hk-package-richtext"
                  dangerouslySetInnerHTML={{ __html: richText }}
                />
              ) : (
                paragraphs.map((p, i) => <p key={i}>{p}</p>)
              )}
            </section>
          )}
          {[
            ["Day-wise itinerary", trip.itinerary],
            ["Inclusions", trip.inclusions],
            ["Exclusions", trip.exclusions],
            ["Important travel information", trip.travelNotes],
          ].map(
            ([heading, value]) =>
              value && (
                <section key={heading}>
                  <h2>{heading}</h2>
                  <ul>
                    {String(value)
                      .split("\n")
                      .filter(Boolean)
                      .map((line, index) => (
                        <li key={index}>{line}</li>
                      ))}
                  </ul>
                </section>
              ),
          )}
          {places.length > 0 && (
            <section>
              <h2>Places to explore</h2>
              <p>
                These are suggested stops. Ask which ones can be included in
                your journey.
              </p>
              <ul>
                {places.map((place) => (
                  <li key={place.name}>
                    <h3>{place.name}</h3>
                    <p>{place.description}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <aside aria-label="Journey details">
          <h2>Your journey</h2>
          <dl>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <a
            className="hk-package-enquire"
            href={href}
            target={hasWhatsApp ? "_blank" : undefined}
            rel={hasWhatsApp ? "noopener noreferrer" : undefined}
            onClick={() =>
              event(hasWhatsApp ? "whatsapp_click" : "package_enquiry_click", {
                package_id: trip.id,
              })
            }
          >
            {hasWhatsApp ? "Enquire on WhatsApp" : "Enquire about this package"}
          </a>
        </aside>
      </div>
      <RelatedContentSliders trip={trip} />
    </article>
  );
}
