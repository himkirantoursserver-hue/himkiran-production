// src/components/layout/Footer.jsx
import React from "react";
import {
  settings,
  trips,
  blogs,
  pages,
  pageUrl,
  tripUrl,
  blogUrl,
} from "../../content.js";
import { event } from "../../tracking.js";
import FloatingContact from "./FloatingContact.jsx";
export default function Footer() {
  return (
    <>
      <footer className="siteFooter">
        <div className="footerColumns">
          <div>
            <a href="/" className="footerBrand">
              <img src={settings.logo} alt={settings.brand} />
            </a>
            <p>Haldwani departures · Uttarakhand</p>
          </div>
          <section>
            <h2>Destinations</h2>
            {trips.map((p) => (
              <a href={tripUrl(p)} key={p.id}>
                {p.name}
              </a>
            ))}
          </section>
          <section>
            <h2>
              <a href="/blogs/">Blogs</a>
            </h2>
            {blogs.map((b) => (
              <a href={blogUrl(b)} key={b.slug}>
                {b.title}
              </a>
            ))}
          </section>
          <section>
            <h2>Explore</h2>
            <a href="/gallery/">Gallery</a>
            <a href="/contact/">Contact Us</a>
            {pages
              .filter((p) => p.showInFooter)
              .map((p) => (
                <a key={p.id} href={pageUrl(p)}>
                  {p.title}
                </a>
              ))}
            {settings.phone && (
              <a
                href={"tel:" + settings.phone}
                onClick={() => event("call_click")}
              >
                Call
              </a>
            )}
            {settings.email && <a href={"mailto:" + settings.email}>Email</a>}
            {settings.address && <p>{settings.address}</p>}
            {settings.socials.map((s) => (
              <a key={s.url} href={s.url}>
                {s.name}
              </a>
            ))}
          </section>
        </div>
        <div className="footerBottom">
          <span>© 2026 {settings.brand}. All rights reserved.</span>
          <span>
            Website developed by:{" "}
            <a
              href="https://umidinfotech.in"
              target="_blank"
              rel="noopener noreferrer"
            >
              UMID Infotech
            </a>
          </span>
          <a href="#top">Back to top</a>
        </div>
      </footer>
      <FloatingContact />
    </>
  );
}
