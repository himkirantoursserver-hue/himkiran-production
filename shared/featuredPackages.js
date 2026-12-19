export const MAX_FEATURED_PACKAGES = 5;
export const FEATURED_LIMIT_ERROR =
  "You can select a maximum of 5 featured packages. Uncheck Featured on an existing package before selecting another.";

export function countFeaturedPackages(packages, exceptId) {
  return packages.filter((pkg) => pkg.featured && pkg.id !== exceptId).length;
}

// Published listings remain complete. Only the hero is limited.
// Protect the layout even if legacy data or a manual DB edit exceeds the limit.
export function selectHeroPackages(packages) {
  return packages
    .filter((pkg) => pkg.status === "published" && pkg.featured)
    .slice(0, MAX_FEATURED_PACKAGES);
}
