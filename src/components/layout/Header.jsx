import React, { useState } from "react";
import { useSite } from "../../content.js";

export default function Header({ path }) {
  const { settings } = useSite();
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <a className="brand" href="/">
        <img src={settings.logo} alt={settings.brand} />
      </a>

      <nav
        id="primary-navigation"
        aria-label="Main navigation"
        className={open ? "open" : ""}
        onClick={() => setOpen(false)}
      >
        {[
          ["Destination", "/destinations/"],
          ["Gallery", "/gallery/"],
          ["Blogs", "/blogs/"],
        ].map(([label, url]) => (
          <a
            key={url}
            href={url}
            aria-current={path === url ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>

      <a className="button compact" href="/contact/">
        Plan my trip
      </a>

      <button
        type="button"
        className="mobileMenu"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
        aria-controls="primary-navigation"
        onClick={() => setOpen((current) => !current)}
        style={{ width: 44, height: 44, flexShrink: 0 }}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
          style={{ display: "block", margin: "auto" }}
        >
          <path
            d={open ? "M6 6l12 12 M18 6L6 18" : "M3 6h18 M3 12h18 M3 18h18"}
          />
        </svg>
      </button>
    </header>
  );
}
