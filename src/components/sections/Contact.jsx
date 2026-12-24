// src/components/sections/Contact.jsx
import React, { useState } from "react";
import { useSite } from "../../content.js";
import { event } from "../../tracking.js";

export default function Contact({ chosen, select, standalone = false, children }) {
  const { home, trips } = useSite();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (sending) return;

    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const payload = {
      name: String(form.get("name") || "").trim(),
      phone: String(form.get("phone") || "").trim(),
      email: String(form.get("email") || "").trim(),
      journey: String(form.get("journey") || ""),
      travelDate: String(form.get("travelDate") || ""),
      size: String(form.get("size") || ""),
      website: String(form.get("website") || ""), // honeypot, must stay empty
    };

    if (!payload.name || !payload.phone || !payload.journey) {
      setError("Please enter your name, mobile number and destination.");
      return;
    }

    setError("");
    setSuccess("");
    setSending(true);

    try {
      const response = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.ok) {
        throw new Error(
          result.error || "We could not send your enquiry. Please try again.",
        );
      }

      event("enquiry_submitted", { package_id: payload.journey });
      setSuccess(
        "Thank you! Your enquiry has been sent. We will call you back soon.",
      );
      formElement.reset();
      select("");
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Network problem. Please check your connection and try again."
          : err.message,
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <section id="contact" className="pad contact">
      <div>
        <span className="label">
          {standalone
            ? "Trip enquiries"
            : (home.enquiryLabel ?? "Trip enquiries")}
        </span>
        {standalone ? <h1>Contact us</h1> : <h2>{home.enquiryTitle}</h2>}
        <p>
          {standalone
            ? "Choose your destination and tell us which number to call."
            : (home.enquiryDescription ??
              "Choose your destination and tell us which number to call.")}
        </p>
        {standalone && children}
      </div>

      <form
        onSubmit={handleSubmit}
        onChange={() => {
          setError("");
          setSuccess("");
        }}
      >
        <label>
          Your name
          <input required name="name" autoComplete="name" maxLength={100} />
        </label>

        <label>
          Mobile number
          <input
            required
            type="tel"
            name="phone"
            autoComplete="tel"
            maxLength={20}
          />
        </label>

        <label>
          Email (optional)
          <input
            type="email"
            name="email"
            autoComplete="email"
            maxLength={120}
          />
        </label>

        <label>
          Journey
          <select
            required
            name="journey"
            value={chosen}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">Choose a destination</option>
            {trips.map((trip) => (
              <option key={trip.id} value={trip.id}>
                {trip.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Travel date
          <input type="date" name="travelDate" />
        </label>

        <label>
          Group size
          <input type="number" name="size" min="1" step="1" />
        </label>

        {/* Honeypot field: hidden from people, filled in by bots */}
        <label
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "-9999px",
            width: 1,
            height: 1,
            overflow: "hidden",
          }}
        >
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>

        <button
          type="submit"
          className="button"
          aria-describedby="callback-help"
          disabled={sending}
        >
          {sending ? "Sending…" : "Request a callback"}
        </button>

        <small id="callback-help" style={{ gridColumn: "1 / -1" }}>
          Your enquiry is sent to our team and we will call you back.
        </small>

        {error && <output role="alert">{error}</output>}
        {success && <output role="status">{success}</output>}
      </form>
    </section>
  );
}
