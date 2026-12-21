import React, { useRef, useState } from "react";
import { useSite, tripUrl } from "../../content.js";
import { event } from "../../tracking.js";
const num = (i) => String(i + 1).padStart(2, "0");
function wa(p, settings) {
  return (
    "https://wa.me/" +
    settings.whatsapp.replace(/\D/g, "") +
    "?text=" +
    encodeURIComponent(
      "Hello Himkiran, I would like to enquire about " + p.name + ".",
    )
  );
}
export default function DestinationHero({ select, explore, heading }) {
  const { home, settings, slides } = useSite();
  const [i, set] = useState(0),
    touch = useRef(null),
    p = slides[i];
  const move = (d) => set((v) => (v + d + slides.length) % slides.length);
  if (!p)
    return (
      <section className="pad">
        <h1>{heading || home.title}</h1>
        <a href={explore ? "#destination-list" : "#journeys"}>
          Explore journeys
        </a>
      </section>
    );
  return (
    <section
      className="hero"
      aria-label="Featured journeys"
      onKeyDown={(e) => {
        if (e.target.tagName === "SELECT") return;
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}
      onTouchStart={(e) => {
        touch.current = [e.touches[0].clientX, e.touches[0].clientY];
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current[0],
          dy = e.changedTouches[0].clientY - touch.current[1];
        if (Math.abs(dx) > 65 && Math.abs(dy) < 50) move(dx < 0 ? 1 : -1);
      }}
    >
      <picture className="scape" key={p.id}>
        <source media="(max-width:760px)" srcSet={p.mobileBanner || p.banner} />
        <img src={p.banner} alt={p.imageAlt} fetchpriority="high" />
      </picture>
      <div className="green" />
      <aside className="routeIndex">
        <span className="label">Route index</span>
        {slides.map((s, k) => (
          <button key={s.id} aria-pressed={i === k} onClick={() => set(k)}>
            <small>{num(k)}</small>
            {s.name}
          </button>
        ))}
      </aside>
      <label className="routeSelect">
        Route index{" "}
        <select value={i} onChange={(e) => set(+e.target.value)}>
          {slides.map((s, k) => (
            <option key={s.id} value={k}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="heroCopy" key={"copy" + p.id}>
        <span className="label">
          {heading || p.region + " Himalaya"} &nbsp; / &nbsp; {p.category}
        </span>
        <h1>{p.name || p.title}</h1>
        <p>{p.description}</p>
        <div className="actions">
          <a
            className="button"
            href={explore ? "#" + p.slug : tripUrl(p)}
            onClick={explore ? (e) => explore(e, p) : undefined}
          >
            {explore ? "Explore " + p.name : "View destination"}
          </a>
          {explore ? null : settings.whatsapp ? (
            <a
              className="textlink"
              href={wa(p, settings)}
              onClick={() => event("whatsapp_click", { package_id: p.id })}
            >
              WhatsApp
            </a>
          ) : (
            <a
              className="textlink"
              href="#contact"
              onClick={() => select(p.id)}
            >
              Enquire
            </a>
          )}
        </div>
      </div>
      {slides.length > 1 && (
        <div className="controls">
          <button aria-label="Previous package" onClick={() => move(-1)}>
            ‹
          </button>
          <span aria-live="polite">
            {num(i)} / {num(slides.length - 1)}
          </span>
          <button aria-label="Next package" onClick={() => move(1)}>
            ›
          </button>
        </div>
      )}
    </section>
  );
}
