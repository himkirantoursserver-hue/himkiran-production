import React, { useState } from "react";

export default function CardImage({ src, alt = "" }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="card-image">
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className="card-image-placeholder"
          role="img"
          aria-label={alt || "Image unavailable"}
        >
          Image unavailable
        </span>
      )}
    </div>
  );
}
