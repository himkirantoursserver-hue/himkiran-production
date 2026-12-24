import React, { useEffect, useId, useRef, useState } from "react";
import { blogUrl, useSite } from "../../content.js";
import { isContentImage, selectRelatedContent } from "../../relatedContent.js";
import "./RelatedContentSliders.css";

const AUTOPLAY_INTERVAL = 4000;

// Native scrolling supports touch swipe, mouse/trackpad and keyboard without an extra dependency.
function scrollStep(element, direction) {
  const first = element?.children[0];
  if (!first) return;
  const second = element.children[1];
  const step = second ? second.offsetLeft - first.offsetLeft : first.getBoundingClientRect().width;
  element.scrollBy({ left: direction * step, behavior: "auto" });
}

function CardSlider({ title, items, renderCard, itemKey, viewAll, children, suspended = false }) {
  const headingId = useId();
  const trackId = useId();
  const track = useRef(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touching, setTouching] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const overflow = edges.previous || edges.next;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    function sync() {
      const previous = element.scrollLeft > 2;
      const next = element.scrollWidth - element.clientWidth - element.scrollLeft > 2;
      setEdges((old) => old.previous === previous && old.next === next
        ? old : { previous, next });
    }
    sync();
    element.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    observer?.observe(element);
    return () => {
      element.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      observer?.disconnect();
    };
  }, [items.length, title]);

  useEffect(() => {
    if (!overflow || hovered || focused || touching || paused || reducedMotion || suspended) return;
    const timer = window.setInterval(() => {
      const element = track.current;
      if (!element || document.hidden || element.scrollWidth - element.clientWidth <= 2) return;
      if (element.scrollWidth - element.clientWidth - element.scrollLeft <= 2) {
        element.scrollTo({ left: 0, behavior: "instant" });
      } else {
        scrollStep(element, 1);
      }
    }, AUTOPLAY_INTERVAL);
    return () => window.clearInterval(timer);
  }, [overflow, hovered, focused, touching, paused, reducedMotion, suspended, items.length]);

  function move(direction) {
    scrollStep(track.current, direction);
  }

  if (!items.length) return null;
  return (
    <section className="related-content-slider" aria-labelledby={headingId}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") setHovered(false); }}
      onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <div className="related-slider-heading">
        <h2 id={headingId}>{title}</h2>
        <div className="related-slider-actions">
          {viewAll && <a className="textlink" href={viewAll.href}>{viewAll.label}</a>}
          {overflow && (
            <div className="related-slider-controls" role="group" aria-label={title + " controls"}>
              <button type="button" aria-label={"Previous " + title} aria-controls={trackId}
                disabled={!edges.previous} onClick={() => move(-1)}>‹</button>
              {!reducedMotion && (
                <button type="button" className="related-slider-autoplay" aria-controls={trackId}
                  aria-label={(paused ? "Resume " : "Pause ") + title + " autoplay"}
                  onClick={() => setPaused((previous) => !previous)}>
                  <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
                </button>
              )}
              <button type="button" aria-label={"Next " + title} aria-controls={trackId}
                disabled={!edges.next} onClick={() => move(1)}>›</button>
            </div>
          )}
        </div>
      </div>
      <ul className="related-slider-track" ref={track} id={trackId}
        tabIndex={overflow ? 0 : undefined} aria-labelledby={headingId}
        onTouchStart={() => setTouching(true)}
        onTouchEnd={() => setTouching(false)}
        onTouchCancel={() => setTouching(false)}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            move(event.key === "ArrowRight" ? 1 : -1);
          }
        }}>
        {items.map((item) => <li key={itemKey(item)}>{renderCard(item)}</li>)}
      </ul>
      {children}
    </section>
  );
}

function GallerySlider({ photos, packageName, all }) {
  const [failed, setFailed] = useState(() => new Set());
  const [active, setActive] = useState(null);
  const dialog = useRef(null);
  const trigger = useRef(null);
  const title = packageName ? packageName + " gallery" : "Destination gallery";
  const visible = photos.filter((photo) => !failed.has(photo.id + ":" + photo.image));

  function open(photo, event) {
    trigger.current = event.currentTarget;
    setActive(photo);
    dialog.current?.showModal();
  }

  function close() {
    setActive(null);
    if (trigger.current?.isConnected) trigger.current.focus();
  }

  return (
    <CardSlider title={title} items={visible} itemKey={(photo) => photo.id} suspended={!!active}
      viewAll={all ? { href: "/gallery/", label: "View full gallery" } : undefined}
      renderCard={(photo) => (
        <button type="button" className="related-gallery-card" aria-haspopup="dialog"
          aria-label={"View " + (photo.caption || photo.alt || "gallery image")}
          onClick={(event) => open(photo, event)}>
          <img src={photo.image} alt={photo.alt || photo.caption || ""} loading="lazy"
            onError={() => setFailed((old) => new Set([...old, photo.id + ":" + photo.image]))} />
          {photo.caption && <span>{photo.caption}</span>}
        </button>
      )}>
      <dialog className="related-gallery-dialog" ref={dialog} aria-label="Gallery image preview" onClose={close}>
        <button type="button" className="close" onClick={() => dialog.current?.close()}>Close</button>
        {active && <>
          <img src={active.image} alt={active.alt || active.caption || ""} />
          {active.caption && <p>{active.caption}</p>}
        </>}
      </dialog>
    </CardSlider>
  );
}

function BlogCard({ blog, trips }) {
  const related = trips.find((trip) => trip.id === blog.packageId);
  const image = [blog.featuredImage, related?.cover, related?.banner].find(isContentImage);
  const [failed, setFailed] = useState(false);
  return (
    <article className="related-blog-card">
      {image && !failed && (
        <a href={blogUrl(blog)} aria-label={blog.title}>
          <img src={image} loading="lazy"
            alt={(image === blog.featuredImage ? blog.featuredImageAlt : related?.imageAlt) || ""}
            onError={() => setFailed(true)} />
        </a>
      )}
      <div className="related-blog-body">
        <h3><a href={blogUrl(blog)}>{blog.title}</a></h3>
        {blog.summary && <p>{blog.summary}</p>}
        <a className="textlink" href={blogUrl(blog)} aria-label={"Read more: " + blog.title}>Read more</a>
      </div>
    </article>
  );
}

export default function RelatedContentSliders({ trip }) {
  const site = useSite();
  const { photos, blogs } = selectRelatedContent(site, trip?.id);
  const scope = trip?.id || "all";
  return (
    <>
      <GallerySlider key={"gallery:" + scope} photos={photos} packageName={trip?.name} all={!trip} />
      <CardSlider key={"blogs:" + scope} title={trip ? "Related blogs" : "Blogs"}
        items={blogs} itemKey={(blog) => blog.slug}
        viewAll={!trip ? { href: "/blogs/", label: "View all blogs" } : undefined}
        renderCard={(blog) => <BlogCard key={blog.slug + ":" + blog.featuredImage}
          blog={blog} trips={site.trips} />} />
    </>
  );
}
