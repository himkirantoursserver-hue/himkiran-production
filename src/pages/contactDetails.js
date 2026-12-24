// Read only the published contact fields. Never substitute another channel.
import { configuredSocials } from "../../shared/socialLinks.js";

export function contactDetails(settings = {}) {
  const clean = (value) => typeof value === "string" ? value.trim() : "";
  const phone = clean(settings.phone);
  const phoneDigits = phone.replace(/\D/g, "");
  const whatsapp = clean(settings.whatsapp).replace(/\D/g, "");
  const email = clean(settings.email);
  const address = clean(settings.address);
  const details = [];

  if (/^[+\d\s().-]+$/.test(phone) && /^\d{7,15}$/.test(phoneDigits)) {
    details.push({
      id: "phone", label: "Call us", value: phone,
      href: "tel:" + (phone.startsWith("+") ? "+" : "") + phoneDigits,
    });
  }
  if (/^[+\d\s().-]+$/.test(clean(settings.whatsapp)) && /^[1-9]\d{7,14}$/.test(whatsapp)) {
    details.push({
      id: "whatsapp", label: "WhatsApp", value: "+" + whatsapp,
      href: "https://wa.me/" + whatsapp, external: true,
    });
  }
  if (/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) {
    details.push({ id: "email", label: "Email", value: email, href: "mailto:" + email });
  }
  if (address) details.push({ id: "address", label: "Office address", value: address });
  return { details, socials: configuredSocials(settings.socials) };
}
