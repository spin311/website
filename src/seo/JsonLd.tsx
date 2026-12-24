import React from "react";

import { serializeJsonLd } from "./structuredData";

/** Structured data for what the page body shows, next to the markup it describes. */
function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}

export default JsonLd;
