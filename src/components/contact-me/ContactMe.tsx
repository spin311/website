import RouteMeta from "../../seo/RouteMeta";
import React from "react";

import Contact from "../footer/contact/Contact";
function ContactMe() {
  return (
    <>
      <RouteMeta path="/contact" />
      <main className="center contact-page">
        <Contact backArrow heading="h1" />
      </main>
    </>
  );
}
export default ContactMe;
