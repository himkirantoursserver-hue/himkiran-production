const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );

export function publicPaths(site, renderer) {
  return [
    ...site.staticRoutes,
    ...site.trips.map(renderer.tripUrl),
    ...site.blogs.map(renderer.blogUrl),
    ...site.pages.map(renderer.pageUrl),
  ];
}
export function pageMetadata(site, url, production = true) {
  const { settings } = site;
  const base = new URL(settings.siteUrl).origin;
  const page = site.route(url),
    canonical = base + url,
    title = page.title + " | " + settings.brand;
  const image = new URL(
    page.image || settings.defaultShareImage || "/images/logo.webp",
    base,
  ).href;
  const meta = (k, v, og = false) =>
    "<meta " +
    (og ? "property" : "name") +
    '="' +
    esc(k) +
    '" content="' +
    esc(v) +
    '">';
  const org = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: settings.brand,
    url: base,
    logo: new URL(settings.logo || "/images/logo.webp", base).href,
  };
  const ld =
    page.type === "home"
      ? [org]
      : page.type === "missing"
        ? []
        : [
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: "Home",
                  item: base + "/",
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: page.title,
                  item: canonical,
                },
              ],
            },
          ];
  if (page.type === "blog")
    ld.push({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: page.title,
      description: page.description,
      image,
      url: canonical,
      author: { "@type": "Organization", name: settings.brand },
      ...(page.item.createdAt ? { datePublished: page.item.createdAt } : {}),
      ...(page.item.updatedAt ? { dateModified: page.item.updatedAt } : {}),
    });
  const head = [
    "<title>" + esc(title) + "</title>",
    meta("description", page.description),
    meta(
      "robots",
      production && page.type !== "missing" && !page.item?.noindex
        ? "index,follow"
        : "noindex,follow",
    ),
    page.type === "missing"
      ? ""
      : '<link rel="canonical" href="' + esc(canonical) + '">',
    ...Object.entries({
      title,
      description: page.description,
      url: canonical,
      type: page.type === "blog" ? "article" : "website",
      site_name: settings.brand,
      image,
      "image:alt": page.item?.imageAlt || page.title,
    }).map(([k, v]) => meta("og:" + k, v, true)),
    ...Object.entries({
      card: "summary_large_image",
      title,
      description: page.description,
      image,
    }).map(([k, v]) => meta("twitter:" + k, v)),
    ...ld.map(
      (o) =>
        '<script type="application/ld+json">' +
        JSON.stringify(o).replace(/</g, "\\u003c") +
        "</script>",
    ),
  ].join("\n");
  const id = settings.gtm;
  const tag =
    production && id
      ? '<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({"gtm.start":new Date().getTime(),event:"gtm.js"});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!="dataLayer"?"&l="+l:"";j.async=true;j.src="https://www.googletagmanager.com/gtm.js?id="+i+dl;f.parentNode.insertBefore(j,f);})(window,document,"script","dataLayer",' +
        JSON.stringify(id).replace(/</g, "\\u003c") +
        ");</script>"
      : "";
  const ns = tag
    ? '<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=' +
      esc(id) +
      '" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>'
    : "";

  return { head: head + tag, tagbody: ns };
}
export function sitemap(site, renderer, production = true) {
  const { route, settings } = site;
  const base = new URL(settings.siteUrl).origin;
  const paths = publicPaths(site, renderer);
  return (
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    (production ? paths.filter((u) => !route(u).item?.noindex) : [])
      .map((u) => {
        const date = route(u).item?.updatedAt;
        const lastmod =
          date && !Number.isNaN(Date.parse(date))
            ? "<lastmod>" + esc(new Date(date).toISOString()) + "</lastmod>"
            : "";
        return "<url><loc>" + esc(base + u) + "</loc>" + lastmod + "</url>";
      })
      .join("") +
    "</urlset>"
  );
}
export function robots(site, production = true) {
  const base = new URL(site.settings.siteUrl).origin;
  return (
    "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n" +
    (production ? "Sitemap: " + base + "/sitemap.xml\n" : "")
  );
}
