import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { selectRelatedContent } from "../src/relatedContent.js";

const site = {
  trips: [{id:"a",status:"published",category:"Pilgrimage"},{id:"b",status:"published",category:"Pilgrimage"},{id:"c",status:"draft"}],
  photos: [
    {id:"1",packageId:"a",image:"https://example.com/a.jpg"},
    {id:"2",packageId:"b",image:"/images/b.jpg"},
    {id:"3",image:"https://example.com/general.jpg"},
    {id:"4",packageId:"a",image:""},
    {id:"5",packageId:"c",image:"https://example.com/draft.jpg"},
    {id:"6",packageId:"a",image:"javascript:bad"},
  ],
  blogs: [
    {slug:"a-old",packageId:"a",status:"published",createdAt:"2026-01-01"},
    {slug:"a-new",packageId:"a",status:"published",createdAt:"2026-02-01"},
    {slug:"b",packageId:"b",status:"published"},
    {slug:"general",status:"published"},
    {slug:"draft",packageId:"a",status:"draft"},
  ],
};
test("destination list includes all valid gallery photos and published blogs, newest first", () => {
  const result = selectRelatedContent(site);
  assert.deepEqual(result.photos.map(p=>p.id), ["1","2","3"]);
  assert.deepEqual(result.blogs.map(b=>b.slug), ["a-new","a-old","b","general"]);
});
test("details match exact package ID, not category; draft and unassigned content never leak", () => {
  const result = selectRelatedContent(site,"a");
  assert.deepEqual(result.photos.map(p=>p.id), ["1"]);
  assert.deepEqual(result.blogs.map(b=>b.slug), ["a-new","a-old"]);
  assert.deepEqual(selectRelatedContent(site,"c"), {photos:[],blogs:[]});
  assert.deepEqual(selectRelatedContent(site,"unknown"), {photos:[],blogs:[]});
  assert.deepEqual(selectRelatedContent({}), {photos:[],blogs:[]});
});
test("both pages render independent sliders and hide empty sections", () => {
  const read = (p) => readFileSync(new URL("../"+p,import.meta.url),"utf8");
  const jsx = read("src/components/sections/RelatedContentSliders.jsx");
  const css = read("src/components/sections/RelatedContentSliders.css");
  assert.match(read("src/pages/DestinationsPage.jsx"), /<RelatedContentSliders \/>/);
  assert.match(read("src/pages/PackageDetailPage.jsx"), /<RelatedContentSliders trip=\{trip\} \/>/);
  assert.match(jsx, /if \(!items.length\) return null/);
  assert.match(jsx, /<GallerySlider[\s\S]*<CardSlider key=\{"blogs:"/);
  assert.match(jsx, /\{overflow &&/);
  assert.match(jsx, /showModal/);
  for (const columns of [" / 4)", " / 3)", " / 2)", "grid-auto-columns: 100%"]) assert.ok(css.includes(columns));
  assert.match(css, /scroll-snap-type: x mandatory/);
});

test("related sliders hide native scrollbars and independently pause and resume autoplay", () => {
  const read = (p) => readFileSync(new URL("../"+p,import.meta.url),"utf8");
  const jsx = read("src/components/sections/RelatedContentSliders.jsx");
  const css = read("src/components/sections/RelatedContentSliders.css");
  assert.match(css, /overflow-x: auto;\s*scrollbar-width: none/);
  assert.match(css, /\.related-slider-track::-webkit-scrollbar\s*\{\s*display: none/);
  assert.match(jsx, /const AUTOPLAY_INTERVAL = 4000/);
  assert.match(jsx, /!overflow \|\| hovered \|\| focused \|\| touching \|\| paused \|\| reducedMotion \|\| suspended/);
  assert.match(jsx, /onPointerEnter=.*setHovered\(true\)/);
  assert.match(jsx, /onPointerLeave=.*setHovered\(false\)/);
  assert.match(jsx, /window\.clearInterval\(timer\)/);
  assert.match(jsx, /scrollTo\(\{ left: 0, behavior: "instant" \}\)/);
  assert.match(jsx, /scrollStep\(element, 1\)/);
  assert.match(jsx, /suspended=\{!!active\}/);
  assert.match(jsx, /prefers-reduced-motion: reduce/);
  assert.match(jsx, /aria-label=\{\(paused \? "Resume " : "Pause "\)/);
});
