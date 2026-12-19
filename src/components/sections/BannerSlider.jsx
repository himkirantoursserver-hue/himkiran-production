import React, { useEffect, useRef, useState } from "react";
import "./BannerSlider.css";

const SLIDE_DURATION = 6500;

export default function BannerSlider({ packages = [] }) {
  const banners = packages.filter((trip) => trip.banner || trip.mobileBanner);
  const count = banners.length;

  const [slide, setSlide] = useState({
    index: 0,
    previous: null,
    direction: "next",
  });

  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchStart = useRef(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);

    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  function changeSlide(step) {
    if (count < 2) return;

    setSlide((current) => ({
      index: (current.index + step + count) % count,
      previous: current.index,
      direction: step > 0 ? "next" : "previous",
    }));
  }

  useEffect(() => {
    if (count < 2 || paused || hovered || focused || reducedMotion) return;

    const timer = window.setInterval(() => {
      if (document.hidden) return;

      setSlide((current) => ({
        index: (current.index + 1) % count,
        previous: current.index,
        direction: "next",
      }));
    }, SLIDE_DURATION);

    return () => window.clearInterval(timer);
  }, [count, slide.index, paused, hovered, focused, reducedMotion]);

  function handleTouchEnd(event) {
    if (!touchStart.current) return;

    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;
    touchStart.current = null;

    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      changeSlide(dx < 0 ? 1 : -1);
    }
  }

  if (!count) return null;

  const current = banners[slide.index % count];
  const previous = slide.previous === null ? null : banners[slide.previous];

  function renderPicture(trip, outgoing = false) {
    return (
      <picture
        className={
          outgoing ? "dk-picture dk-outgoing" : "dk-picture dk-incoming"
        }
      >
        <source
          media="(max-width: 760px)"
          srcSet={trip.mobileBanner || trip.banner}
        />
        <img
          src={trip.banner || trip.mobileBanner}
          alt={outgoing ? "" : trip.imageAlt || trip.name}
          decoding="async"
        />
      </picture>
    );
  }

  return (
    <section
      className="dk-banner"
      aria-label="Destination photographs"
      aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        setFocused(event.currentTarget.contains(event.relatedTarget));
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          changeSlide(event.key === "ArrowRight" ? 1 : -1);
        }
      }}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        touchStart.current = { x: touch.clientX, y: touch.clientY };
      }}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStart.current = null;
      }}
    >
      <div
        key={current.id}
        className={`dk-scene ${previous ? "dk-changing" : ""}`}
        data-direction={slide.direction}
      >
        {previous && renderPicture(previous, true)}
        {renderPicture(current)}
      </div>

      {count > 1 && (
        <div
          className="dk-controls"
          role="group"
          aria-label="Slideshow controls"
        >
          <button
            type="button"
            aria-label="Previous image"
            onClick={() => changeSlide(-1)}
          >
            <span className="dk-arrow dk-left" aria-hidden="true" />
          </button>

          {!reducedMotion && (
            <button
              type="button"
              aria-label={paused ? "Resume autoplay" : "Pause autoplay"}
              onClick={() => setPaused((value) => !value)}
            >
              <span
                className={paused ? "dk-play" : "dk-pause"}
                aria-hidden="true"
              />
            </button>
          )}

          <button
            type="button"
            aria-label="Next image"
            onClick={() => changeSlide(1)}
          >
            <span className="dk-arrow" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
