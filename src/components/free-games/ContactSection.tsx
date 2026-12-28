import React from "react";

import { useLanguage } from "../../context/LanguageContext";
import LocalLink from "../local-link/LocalLink";

/** Links to the contact form, with `subject` telling which page the message is about. */
function ContactSection({ subject }: { subject: string }) {
  const { text } = useLanguage();
  const t = text.FREE_GAMES;

  return (
    <section id="contact">
      <h2>{text.CONTACT.title}</h2>
      <p>
        {t.contact_text}{" "}
        <LocalLink to={`/contact?subject=${encodeURIComponent(subject)}`}>
          {t.contact_link}
        </LocalLink>
      </p>
    </section>
  );
}

export default ContactSection;
