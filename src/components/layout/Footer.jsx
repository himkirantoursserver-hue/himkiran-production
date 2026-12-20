// src/components/layout/Footer.jsx
import React from "react";
import { useSite, pageUrl, tripUrl, blogUrl } from "../../content.js";
import { event } from "../../tracking.js";
import FloatingContact, {
  PHONE_PATH,
  WHATSAPP_PATH,
} from "./FloatingContact.jsx";
import { configuredSocials } from "../../../shared/socialLinks.js";
import { SocialIcon } from "./FooterIcons.jsx";
export default function Footer() {
  const { settings, trips, blogs, pages } = useSite();
  const socials = configuredSocials(settings.socials);
  const phone = String(settings.phone || "").trim();
  const phoneDigits = phone.replace(/\D/g, "");
  const phoneHref = (phone.startsWith("+") ? "+" : "") + phoneDigits;
  const whatsapp = String(settings.whatsapp || "")
    .trim()
    .replace(/\D/g, "");
  const hasPhone = /^\d{7,15}$/.test(phoneDigits);
  const hasWhatsApp = /^[1-9]\d{7,14}$/.test(whatsapp);
  return (
    <>
      <footer className="siteFooter">
        <div className="footerColumns">
          <div>
            <a href="/" className="footerBrand">
              <img src={settings.logo} alt={settings.brand} />
            </a>
            <p>Haldwani departures · Uttarakhand</p>
            {socials.length > 0 && (
              <nav className="footer-socials" aria-label="Social media">
                {socials.map((s) => (
                  <a
                    key={s.id}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.name}
                    title={s.name}
                  >
                    <SocialIcon platform={s.id} />
                  </a>
                ))}
              </nav>
            )}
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
            {hasPhone && (
              <a
                className="footer-contact-link"
                aria-label={"Call " + phone}
                href={"tel:" + phoneHref}
                onClick={() => event("call_click", { source: "footer" })}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={PHONE_PATH} />
                </svg>
                <span>{phone}</span>
              </a>
            )}
            {hasWhatsApp && (
              <a
                className="footer-contact-link"
                aria-label={"WhatsApp +" + whatsapp}
                href={"https://wa.me/" + whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => event("whatsapp_click", { source: "footer" })}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d={WHATSAPP_PATH} />
                </svg>
                <span>+{whatsapp}</span>
              </a>
            )}
            {settings.email && <a href={"mailto:" + settings.email}>Email</a>}
            {settings.address && <p>{settings.address}</p>}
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
