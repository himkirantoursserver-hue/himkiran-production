import React from "react";
import { ik } from "../imagekit.js";
import { destinationsPage as copy, trips } from "../content.js";
import BannerSlider from "../components/sections/BannerSlider.jsx";
import DestinationListing from "../components/sections/DestinationListing.jsx";
import WhyChooseHimkiran from "../components/sections/WhyChooseHimkiran.jsx";

export default function DestinationsPage({ page = 1, onPage }) {
  return (
    <>
      <h1 className="dk-page-title">{copy.listingTitle}</h1>
      <div className="dk-hero-wrap">
        <BannerSlider packages={trips} />
      </div>
      <DestinationListing
        title={copy.listingTitle}
        trips={trips}
        page={page}
        onPage={onPage}
      />

      <WhyChooseHimkiran
        content={copy.why}
        image={
          copy.why.image
            ? { cover: ik(copy.why.image, 880), imageAlt: copy.why.imageAlt }
            : trips.find((trip) => trip.id === copy.why.imagePackageId)
        }
      />
    </>
  );
}
