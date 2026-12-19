import React from "react";
import { destinationsPage as copy, trips } from "../content.js";
import BannerSlider from "../components/sections/BannerSlider.jsx";
import DestinationListing from "../components/sections/DestinationListing.jsx";
import WhyChooseHimkiran from "../components/sections/WhyChooseHimkiran.jsx";

export default function DestinationsPage({ page = 1, onPage }) {
  return (
    <>
      <div className="dk-hero-wrap">
        <BannerSlider packages={trips} />

        <div className="dk-hero-overlay">
          <div className="dk-hero-copy">
            <h1>{copy.heroTitle}</h1>
            <p>{copy.heroDescription}</p>
          </div>
        </div>
      </div>
      <DestinationListing
        title={copy.listingTitle}
        trips={trips}
        page={page}
        onPage={onPage}
      />

      <WhyChooseHimkiran
        content={copy.why}
        image={trips.find((trip) => trip.id === copy.why.imagePackageId)}
      />
    </>
  );
}
