// src/content.js
import destinationsPage from "@site-data/destinationsPage.json";
export { destinationsPage };
export const enquiryUrl = (p) =>
  "/contact/?package=" + encodeURIComponent(p.slug);
import pageData from "@site-data/pages.json";
import packages from "@site-data/packages.json";
import blogData from "@site-data/blogs.json";
import rawSettings from "@site-data/settings.json";
import home from "@site-data/homepage.json";
import faq from "@site-data/faqs.json";
import galleryData from "@site-data/gallery.json";
import { ik } from "./imagekit.js";
import { destinationPagePaths } from "../shared/packagePagination.js";
import { selectHeroPackages } from "../shared/featuredPackages.js";
export { home, faq };

// Every image path in the published database snapshot is converted to an ImageKit URL here, once,
// so no component needs to know about ImageKit.
export const settings = {
  ...rawSettings,
  logo: ik(rawSettings.logo, 420),
  defaultShareImage: ik(rawSettings.defaultShareImage),
};
export const photos = galleryData.map((photo) => ({
  ...photo,
  image: ik(photo.image, 880),
}));
export const trips = packages
  .filter((p) => p.status === "published")
  .map((p) => ({
    ...p,
    banner: ik(p.banner, 1680),
    mobileBanner: ik(p.mobileBanner, 800),
    cover: ik(p.cover, 880),
    shareImage: ik(p.shareImage),
  }))
  .sort((a, b) => a.sortOrder - b.sortOrder);
export const slides = selectHeroPackages(trips);
export const blogs = blogData
  .filter((b) => b.status === "published")
  .map((b) => ({ ...b, featuredImage: ik(b.featuredImage, 1680) }));
export const tripUrl = (p) => "/tour-packages/" + p.slug + "/";
export const pages = pageData.filter((p) => p.status === "published");
export const pageUrl = (p) => "/pages/" + p.slug + "/";
const listingPaths = destinationPagePaths(trips.length);
export const staticRoutes = [
  "/",
  ...listingPaths,
  "/gallery/",
  "/contact/",
  "/blogs/",
];
export const blogUrl = (b) => "/travel-guides/" + b.slug + "/";
export function route(path) {
  const clean = path.replace(/\/+$/, "") + "/";
  if (clean === "/gallery/") {
    return {
      type: "gallery",
      title: "Destination gallery",
      description:
        "Browse images of Kumaon trekking routes and pilgrimage destinations with Himkiran Expeditions.",
      path: clean,
    };
  }
  if (clean === "/")
    return {
      type: "home",
      title: home.title,
      description: home.description,
      path: "/",
    };
  if (listingPaths.includes(clean)) {
    const listPage = listingPaths.indexOf(clean) + 1;
    return {
      type: "destinations",
      title:
        destinationsPage.title + (listPage > 1 ? ` – Page ${listPage}` : ""),
      description:
        destinationsPage.description +
        (listPage > 1 ? ` Page ${listPage}.` : ""),
      listPage,
      path: clean,
    };
  }
  if (clean === "/contact/")
    return {
      type: "contact",
      title: "Contact us",
      description:
        "Enquire about your preferred Himkiran destination, group size and travel month.",
      path: clean,
    };
  if (clean === "/blogs/")
    return {
      type: "blogs",
      title: "Blogs",
      description:
        "Read travel articles about Kumaon pilgrimages, trekking routes and departures from Haldwani.",
      path: clean,
    };
  const custom = pages.find((p) => pageUrl(p) === clean);
  if (custom)
    return {
      type: "custom",
      item: custom,
      title: custom.seoTitle || custom.title,
      description: custom.seoDescription || custom.summary,
      path: clean,
    };
  const p = trips.find((p) => tripUrl(p) === clean);
  if (p)
    return {
      type: "trip",
      item: p,
      title: p.seoTitle || p.title,
      description: p.seoDescription || p.description,
      image: p.shareImage || p.cover,
      path: clean,
    };
  const b = blogs.find((b) => blogUrl(b) === clean);
  if (b)
    return {
      type: "blog",
      item: b,
      title: b.seoTitle || b.title,
      description: b.seoDescription || b.summary,
      image:
        b.featuredImage || trips.find((p) => p.id === b.packageId)?.shareImage,
      path: clean,
    };
  return {
    type: "missing",
    title: "Page not found",
    description: "Find your way back to the route index.",
    path: "/404.html",
  };
}
