import React, { useEffect, useState } from "react";
import { useSite } from "../content.js";
import { event } from "../tracking.js";
import Contact from "../components/sections/Contact.jsx";
import { PHONE_PATH, WHATSAPP_PATH } from "../components/layout/FloatingContact.jsx";
import { SocialIcon } from "../components/layout/FooterIcons.jsx";
import { contactDetails } from "./contactDetails.js";
import "./ContactPage.css";

function ContactIcon({ type }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24"
      fill={type === "whatsapp" ? "currentColor" : "none"}
      stroke={type === "whatsapp" ? "none" : "currentColor"}
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true"
    >
      {type === "phone" && <path d={PHONE_PATH} />}
      {type === "whatsapp" && <path d={WHATSAPP_PATH} />}
      {type === "email" && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>}
      {type === "address" && <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>}
    </svg>
  );
}

function ContactInformation({ settings }) {
  const { details, socials } = contactDetails(settings);
  if (!details.length && !socials.length) return null;
  return (
    <section className="contact-information" aria-label="Contact information">
      {details.length > 0 && (
        <ul className="contact-information-list">
          {details.map((detail) => {
            const content = <>
              <span className={"contact-information-icon contact-information-icon--" + detail.id}>
                <ContactIcon type={detail.id} />
              </span>
              <span className="contact-information-copy">
                <span className="contact-information-label">{detail.label}</span>
                <span className="contact-information-value">{detail.value}</span>
              </span>
            </>;
            return (
              <li key={detail.id}>
                {detail.href ? (
                  <a className="contact-information-item" href={detail.href}
                    target={detail.external ? "_blank" : undefined}
                    rel={detail.external ? "noopener noreferrer" : undefined}
                    onClick={() => {
                      if (detail.id === "phone") event("call_click", { source: "contact_page" });
                      if (detail.id === "whatsapp") event("whatsapp_click", { source: "contact_page" });
                    }}
                  >{content}</a>
                ) : <div className="contact-information-item">{content}</div>}
              </li>
            );
          })}
        </ul>
      )}
      {socials.length > 0 && (
        <nav className="contact-information-socials" aria-label="Social media">
          {socials.map((social) => (
            <a key={social.id} href={social.url} target="_blank" rel="noopener noreferrer"
              aria-label={social.name} title={social.name}
              className={"contact-social--" + social.id}
            ><SocialIcon platform={social.id} /></a>
          ))}
        </nav>
      )}
    </section>
  );
}

export default function ContactPage() {
  const { trips, settings } = useSite();
  const [chosen, select] = useState("");
  useEffect(() => {
    const slug = new URLSearchParams(location.search).get("package");
    select(trips.find((p) => p.slug === slug)?.id || "");
  }, []);
  return (
    <>
      <Contact standalone chosen={chosen} select={select} />
      <ContactInformation settings={settings} />
    </>
  );
}
