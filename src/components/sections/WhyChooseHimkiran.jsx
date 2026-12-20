import React from "react";

export default function WhyChooseHimkiran({ content, image }) {
  return (
    <section className="destWhy">
      {image && (
        <img
          loading="lazy"
          src={image.cover}
          alt={content.imageAlt ?? image.imageAlt ?? ""}
        />
      )}
      <div>
        <h2>{content.title}</h2>
        {(content.points || []).map((point, index) => (
          <div className="whyPoint" key={index}>
            <h3>{point.title}</h3>
            <p>{point.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
