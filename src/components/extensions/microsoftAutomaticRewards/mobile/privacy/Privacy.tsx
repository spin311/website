import "./Privacy.css";
import React from "react";

import { useLanguage } from "../../../../../context/LanguageContext";
import RouteMeta from "../../../../../seo/RouteMeta";

/** The Android app's privacy policy; the Play Store listing links to it. */
function Privacy() {
  const { text, formatHtml } = useLanguage();
  return (
    <>
      <RouteMeta path="/microsoft-automatic-rewards/mobile/privacy" />
      <main className="terms">
        <h1>{text.APP_PRIVACY.title}</h1>
        {formatHtml(text.APP_PRIVACY.body)}
      </main>
    </>
  );
}

export default Privacy;
