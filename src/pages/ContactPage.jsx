import React, { useEffect, useState } from "react";
import { useSite } from "../content.js";
import Contact from "../components/sections/Contact.jsx";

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
      {(settings.address || settings.phone || settings.email) && (
        <section className="pad">
          <h2>Contact details</h2>
          {settings.address && <p>{settings.address}</p>}
          {settings.phone && (
            <p>
              <a href={"tel:" + settings.phone}>{settings.phone}</a>
            </p>
          )}
          {settings.email && (
            <p>
              <a href={"mailto:" + settings.email}>{settings.email}</a>
            </p>
          )}
        </section>
      )}
    </>
  );
}
