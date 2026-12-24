// Use the existing published snapshot and explicit package relationships only.
export function isContentImage(value) {
  return typeof value === "string" &&
    /^(https:\/\/[^\s]+|\/images\/[\w./-]+)$/.test(value);
}

export function selectRelatedContent({ trips = [], photos = [], blogs = [] }, packageId) {
  const ids = new Set(trips.filter((trip) => trip.status === "published").map((trip) => trip.id));
  const scoped = packageId !== undefined;
  const matches = (item) => scoped
    ? ids.has(packageId) && item.packageId === packageId
    : true;
  return {
    photos: photos.filter((photo) =>
      isContentImage(photo.image) &&
      (!photo.packageId || ids.has(photo.packageId)) &&
      matches(photo)),
    blogs: blogs.filter((blog) => blog.status === "published" && matches(blog))
      .slice()
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
  };
}
