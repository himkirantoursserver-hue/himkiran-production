import React from "react";
import { ik } from "../imagekit.js";
import { useSite } from "../content.js";
import BannerSlider from "../components/sections/BannerSlider.jsx";
import DestinationListing from "../components/sections/DestinationListing.jsx";
import WhyChooseHimkiran from "../components/sections/WhyChooseHimkiran.jsx";
import RelatedContentSliders from "../components/sections/RelatedContentSliders.jsx";

export default function DestinationsPage({ page = 1, onPage }) {
  const { destinationsPage: copy, trips } = useSite();
  const why = copy.why || {};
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
        content={why}
        image={
          why.image
            ? { cover: ik(why.image, 880), imageAlt: why.imageAlt }
            : trips.find((trip) => trip.id === why.imagePackageId)
        }
      />
      <RelatedContentSliders />
    </>
  );
}
