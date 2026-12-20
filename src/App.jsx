import CardImage from "./components/cards/CardImage.jsx";
import { ik } from "./imagekit.js";
// src/App.jsx
import PackagePagination from "./components/PackagePagination.jsx";
import {
  HOME_PAGE_SIZE,
  paginatePackages,
  destinationPagePath,
} from "../shared/packagePagination.js";
import DestinationHero from "./components/sections/DestinationHero.jsx";
import PackageDetailPage from "./pages/PackageDetailPage.jsx";
import Header from "./components/layout/Header.jsx";
import Footer from "./components/layout/Footer.jsx";
import Contact from "./components/sections/Contact.jsx";
import ContactPage from "./pages/ContactPage.jsx";
import DestinationsPage from "./pages/DestinationsPage.jsx";
import { event } from "./tracking.js";
import "./blogContent.css";
import React, { useEffect, useRef, useState } from "react";
import { useSite, tripUrl, blogUrl, enquiryUrl } from "./content.js";
function Catalogue() {
  const { home, trips } = useSite();
  const [filter, set] = useState("All");
  const [page, setPage] = useState(1);
  const pagination = paginatePackages(
    trips.filter((p) => filter === "All" || p.category === filter),
    page,
    HOME_PAGE_SIZE,
  );
  const section = useRef(null);
  function changePage(number) {
    setPage(number);
    section.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView({ block: "start" });
  }
  return (
    <section
      ref={section}
      tabIndex={-1}
      id="journeys"
      className="pad catalogue"
    >
      <div className="sectionhead">
        <div>
          <span className="label">
            {home.packagesLabel ?? "The route collection"}
          </span>
          <h2>{home.packagesTitle}</h2>
        </div>
        <div className="filters">
          {["All", ...new Set(trips.map((p) => p.category))].map((k) => (
            <button
              key={k}
              aria-pressed={k === filter}
              onClick={() => {
                set(k);
                setPage(1);
              }}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
      <div className="rows">
        {pagination.items.map((p) => (
          <a className="row" href={tripUrl(p)} key={p.id}>
            <img loading="lazy" src={p.cover} alt="" />
            <div>
              <span className="label">{p.category}</span>
              <h3>{p.name}</h3>
            </div>
            <div className="rowDetail">
              {p.region} Himalaya<small>From {p.departure}</small>
            </div>
            <div className="rowMore">
              {p.duration && <small>{p.duration}</small>}
              {p.price && <small>{p.price}</small>}
              <span>View destination</span>
            </div>
          </a>
        ))}
      </div>
      {!pagination.total && (
        <p>No destinations available in this category yet.</p>
      )}
      <PackagePagination
        pagination={pagination}
        onPage={changePage}
        label="Route collection pages"
      />
      <div className="route-collection-all">
        <a className="textlink" href="/destinations/">
          View all destinations
        </a>
      </div>
    </section>
  );
}
function Gallery({ standalone = false }) {
  const { home, trips, photos } = useSite();
  const dialog = useRef(null);
  const [category, setCategory] = useState("");
  const [activeId, setActiveId] = useState(null);

  const packagesById = new Map(trips.map((trip) => [trip.id, trip]));
  const categories = [
    ...new Set(
      photos
        .map((photo) => packagesById.get(photo.packageId)?.category)
        .filter(Boolean),
    ),
  ];

  const visiblePhotos = category
    ? photos.filter(
        (photo) => packagesById.get(photo.packageId)?.category === category,
      )
    : photos;

  const activePhoto = photos.find((photo) => photo.id === activeId);
  const activePackage = packagesById.get(activePhoto?.packageId);

  function openPhoto(photo) {
    setActiveId(photo.id);
    dialog.current?.showModal();
  }

  return (
    <section className="pad" id="gallery">
      <div className="sectionhead">
        {standalone ? (
          <div>
            <h1>Destination gallery</h1>
            <p>
              Explore Kumaon’s trekking routes and pilgrimage destinations in
              pictures.
            </p>
          </div>
        ) : (
          <>
            <h2>{home.galleryTitle}</h2>
            <a className="textlink" href="/gallery/">
              View full gallery
            </a>
          </>
        )}
      </div>

      {standalone && categories.length > 0 && (
        <div
          className="gallery-filters"
          role="group"
          aria-label="Filter gallery by journey type"
        >
          {["", ...categories].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === category}
              onClick={() => setCategory(value)}
            >
              {value || "All"}
            </button>
          ))}
        </div>
      )}

      <div className="gallery">
        {visiblePhotos.map((photo) => (
          <button
            key={photo.id}
            type="button"
            aria-haspopup="dialog"
            onClick={() => openPhoto(photo)}
          >
            <img src={photo.image} alt={photo.alt} loading="lazy" />
            <span>{photo.caption}</span>
          </button>
        ))}
      </div>

      <dialog
        ref={dialog}
        aria-label="Gallery image preview"
        onClose={() => setActiveId(null)}
      >
        <button
          type="button"
          className="close"
          onClick={() => dialog.current?.close()}
        >
          Close
        </button>
        {activePhoto && (
          <>
            <img src={activePhoto.image} alt={activePhoto.alt} />
            <h3>{activePhoto.caption}</h3>
            {standalone && activePackage && (
              <a className="textlink" href={tripUrl(activePackage)}>
                Explore {activePackage.name}
              </a>
            )}
          </>
        )}
      </dialog>
    </section>
  );
}
function Homepage() {
  const { home, trips, faq } = useSite();
  const [chosen, select] = useState(trips[0]?.id || "");
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("package");
    if (trips.some((p) => p.id === q)) select(q);
  }, []);
  const intro = trips.find((p) => p.id === home.introPhotoId);
  const introImage = home.introImage ? ik(home.introImage, 880) : intro?.cover;
  return (
    <>
      <DestinationHero select={select} />
      <Catalogue />
      <section className="intro">
        {introImage && (
          <img
            loading="lazy"
            src={introImage}
            alt={home.introImageAlt ?? intro?.imageAlt ?? ""}
          />
        )}
        <div>
          <span className="label">
            {home.introLabel ?? "Himkiran Expeditions"}
          </span>
          <h2>{home.introTitle}</h2>
          <p>{home.introText}</p>
        </div>
      </section>
      <Gallery />
      <HomeBlogs />
      <section className="pad faq">
        <h2>{home.faqTitle}</h2>
        <div>
          {faq.map((f) => (
            <details key={f.question}>
              <summary>{f.question}</summary>
              <p>{f.answer}</p>
            </details>
          ))}
        </div>
      </section>
      <Contact chosen={chosen} select={select} />
    </>
  );
}
function Detail({ page }) {
  const { trips } = useSite();
  const blog = page.item;
  const related = trips.find((trip) => trip.id === blog.packageId);
  const banner = blog.featuredImage || related?.banner || related?.cover;
  const imageAlt = blog.featuredImage
    ? blog.featuredImageAlt || ""
    : related?.imageAlt || "";

  return (
    <article className="blog-article">
      {banner && (
        <img className="blog-article-banner" src={banner} alt={imageAlt} />
      )}

      <div className="blog-article-container">
        <div className="blog-breadcrumb">
          <a href="/">Home</a> / <a href="/blogs/">Blogs</a>
        </div>

        <h1>{blog.title}</h1>
        <p className="blog-summary">{blog.summary}</p>

        {blog.content ? (
          <div
            className="blog-content"
            dangerouslySetInnerHTML={{ __html: blog.content }}
          />
        ) : (
          <>
            <h2>Planning notes</h2>
            {(blog.paragraphs || []).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </>
        )}

        {related && (
          <a className="button" href={tripUrl(related)}>
            Explore {related.name}
          </a>
        )}
      </div>
    </article>
  );
}

function HomeBlogs() {
  const { home, blogs, trips } = useSite();
  const latest = [...blogs]
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
    )
    .slice(0, 4);
  if (!latest.length) return null;
  return (
    <section className="pad home-blogs" id="home-blogs">
      <div className="sectionhead">
        <h2>{home.journalTitle ?? "Before you go"}</h2>
        <a className="textlink" href="/blogs/">
          View all blogs
        </a>
      </div>
      <div className="home-blog-grid">
        {latest.map((blog) => {
          const related = trips.find((trip) => trip.id === blog.packageId);
          const cover = blog.featuredImage || related?.cover || related?.banner;
          return (
            <article className="home-blog-card" key={blog.slug}>
              <a href={blogUrl(blog)} aria-label={blog.title}>
                <CardImage
                  key={cover}
                  src={cover}
                  alt={
                    blog.featuredImage
                      ? blog.featuredImageAlt
                      : related?.imageAlt
                  }
                />
              </a>
              <div className="home-blog-body">
                <h3>
                  <a href={blogUrl(blog)}>{blog.title}</a>
                </h3>
                <p>{blog.summary}</p>
                <a
                  className="textlink"
                  href={blogUrl(blog)}
                  aria-label={"Read more: " + blog.title}
                >
                  Read more
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
function BlogIndex() {
  const { blogs, trips } = useSite();
  return (
    <section className="pad guides">
      <h1>Blogs</h1>

      <div>
        {blogs.map((blog) => {
          const related = trips.find((trip) => trip.id === blog.packageId);
          const cover = blog.featuredImage || related?.cover || related?.banner;

          return (
            <a key={blog.slug} href={blogUrl(blog)}>
              {cover && <img className="blog-card-cover" src={cover} alt="" />}
              <h2>{blog.title}</h2>
              <p>{blog.summary}</p>
              <u>Read article</u>
            </a>
          );
        })}
      </div>
    </section>
  );
}
export default function App({ path }) {
  const { route, settings } = useSite();
  const [activePath, setActivePath] = useState(path);
  const page = route(activePath);
  useEffect(() => {
    const onPop = () => setActivePath(location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  function navigateDestinationPage(number) {
    const next = destinationPagePath(number);
    if (location.pathname !== next) history.pushState(null, "", next);
    setActivePath(next);
  }
  useEffect(() => {
    document.title = page.title + " | " + settings.brand;
    if (page.type === "destinations") {
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) canonical.href = new URL(page.path, settings.siteUrl).href;
    }
    if (page.type === "trip")
      event("view_destination", { package_id: page.item.id });
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((x) => {
          if (x.isIntersecting) {
            x.target.classList.add("arrive");
            observer.unobserve(x.target);
          }
        });
      },
      { threshold: 0.08 },
    );
    document
      .querySelectorAll("main > section:not(.hero)")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activePath]);
  return (
    <div id="top">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header
        path={page.type === "destinations" ? "/destinations/" : page.path}
      />
      <main id="main">
        {page.type === "home" ? (
          <Homepage />
        ) : page.type === "gallery" ? (
          <Gallery standalone />
        ) : page.type === "destinations" ? (
          <DestinationsPage
            page={page.listPage}
            onPage={navigateDestinationPage}
          />
        ) : page.type === "contact" ? (
          <ContactPage />
        ) : page.type === "blogs" ? (
          <BlogIndex />
        ) : page.type === "custom" ? (
          <article className="blog-article">
            <div className="blog-article-container">
              <h1>{page.item.title}</h1>
              <p className="blog-summary">{page.item.summary}</p>
              <div
                className="blog-content"
                dangerouslySetInnerHTML={{ __html: page.item.content }}
              />
            </div>
          </article>
        ) : page.type === "missing" ? (
          <article className="detail pad">
            <h1>Page not found</h1>
            <a href="/">Return to the route index</a>
          </article>
        ) : page.type === "trip" ? (
          <PackageDetailPage trip={page.item} />
        ) : (
          <Detail page={page} />
        )}
      </main>
      <Footer />
    </div>
  );
}
