import React from "react";
import { renderToString } from "react-dom/server";
import App from "./App.jsx";
export {
  settings,
  trips,
  blogs,
  pages,
  pageUrl,
  staticRoutes,
  route,
  tripUrl,
  blogUrl,
} from "./content.js";
export function render(path) {
  return renderToString(<App path={path} />);
}
