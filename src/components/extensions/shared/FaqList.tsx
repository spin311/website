import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { useLanguage } from "../../../context/LanguageContext";
import JsonLd from "../../../seo/JsonLd";
import { faqPage } from "../../../seo/structuredData";

type FaqListProps = {
  group: string;
  count: number;
  /** Anchors for questions a link opens, e.g. the extension popup's link to #epic-sign-in. */
  ids?: Record<number, string>;
};

/** Questions `q1…qN` and answers `a1…aN` of a translation group, as disclosures. */
function FaqList({ group, count, ids = {} }: FaqListProps) {
  const { text, formatHtml } = useLanguage();
  const { hash } = useLocation();
  const numbers = Array.from({ length: count }, (_, i) => i + 1);

  // After render rather than as a prop, so the prerendered page (which has no hash) matches.
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target instanceof HTMLDetailsElement) {
      target.open = true;
    }
  }, [hash]);

  return (
    <div className="ext-faq">
      <JsonLd
        data={faqPage(
          numbers.map((n) => ({
            question: text[group][`q${n}`],
            answer: text[group][`a${n}`],
          })),
        )}
      />
      {numbers.map((n) => (
        <details key={n} id={ids[n]}>
          <summary>{text[group][`q${n}`]}</summary>
          <p>{formatHtml(text[group][`a${n}`])}</p>
        </details>
      ))}
    </div>
  );
}

export default FaqList;
