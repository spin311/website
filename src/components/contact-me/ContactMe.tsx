import RouteMeta from "../../seo/RouteMeta";
import React from "react";

import Contact from "../footer/contact/Contact";
function ContactMe() {
  return (
    <>
      <RouteMeta path="/contact" />
      <main className={"center"}>
        <Contact classes={"w-40"} backArrow={true} heading="h1" />
      </main>
    </>
  );
}
export default ContactMe;
