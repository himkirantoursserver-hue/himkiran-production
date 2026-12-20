import React from "react";
import { renderToString } from "react-dom/server";
import App from "./App.jsx";
import {
  SiteContext,
  createSiteContent,
  pageUrl,
  tripUrl,
  blogUrl,
} from "./content.js";
export { createSiteContent, pageUrl, tripUrl, blogUrl };
export function render(path, site) {
  return renderToString(
    <SiteContext.Provider value={site}>
      <App path={path} />
    </SiteContext.Provider>,
  );
}
