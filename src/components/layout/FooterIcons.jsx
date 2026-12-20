import React from "react";
// Platform marks are displayed only for validated, configured profiles.
export function SocialIcon({ platform }) {
  const paths = {
    instagram: (
      <>
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle
          cx="12"
          cy="12"
          r="4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cx="17.5" cy="6.5" r="1.2" />
      </>
    ),
    facebook: (
      <path d="M14 22v-9h3l.5-3.5H14V7.3c0-1 .3-1.8 1.8-1.8H18V2.4c-.5-.2-1.7-.4-3-.4-3 0-5 1.8-5 5v2.5H7V13h3v9z" />
    ),
    youtube: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <path d="m10 9 6 3-6 3z" fill="var(--footer-icon-cutout, #f0f1e8)" />
      </>
    ),
    linkedin: (
      <>
        <circle cx="5" cy="5" r="2" />
        <path d="M3 9h4v12H3zm7 0h4v1.6c.8-1.3 2-2 3.7-2C21 8.6 22 11 22 14v7h-4v-6.5c0-1.6-.6-2.5-1.8-2.5-1.4 0-2.2 1-2.2 2.5V21h-4z" />
      </>
    ),
    x: (
      <path d="M3 3h4.7l5.1 6.8L18.7 3H21l-7.1 8.4L21.7 21H17l-5.6-7.4L5.1 21H2.7l7.6-9zM6.1 4.8 18 19.2h1.1L7.2 4.8z" />
    ),
  };
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      {paths[platform]}
    </svg>
  );
}
