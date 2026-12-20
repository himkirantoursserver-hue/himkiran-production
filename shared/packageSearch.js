const normalize = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// Search the full published list, preserving the existing display order.
export function searchPackages(trips, category = "All", query = "") {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  return trips.filter((trip) => {
    if (category !== "All" && trip.category !== category) return false;
    const haystack = normalize(
      [
        trip.name,
        trip.title,
        trip.slug,
        trip.category,
        trip.region,
        trip.departure,
        trip.description,
        trip.duration,
        trip.price,
        ...(Array.isArray(trip.tags) ? trip.tags : []),
      ]
        .filter(Boolean)
        .join(" "),
    );
    return tokens.every((token) => haystack.includes(token));
  });
}
