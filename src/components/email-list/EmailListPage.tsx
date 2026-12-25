import "../privacy/PrivacyPolicy.css";
import "./EmailList.css";
import React, { useEffect, useState } from "react";

import { useLanguage } from "../../context/LanguageContext";
import RouteMeta from "../../seo/RouteMeta";
import BackArrow from "../back-arrow/BackArrow";
import Footer from "../footer/Footer";
import LocalLink from "../local-link/LocalLink";
import { confirmSignUp, confirmToken, EmailListError } from "./emailListApi";
import EmailSignUp from "./EmailSignUp";

export const EMAIL_LIST_PATH = "/free-games/email";

/** A button and not a confirmation on load: mail scanners open the links in an email. */
function ConfirmSignUp({ token }: { token: string }) {
  const { text } = useLanguage();
  const t = text.EMAIL_LIST;
  const [state, setState] = useState<
    "ready" | "sending" | "confirmed" | EmailListError
  >("ready");

  const confirm = async () => {
    setState("sending");
    setState((await confirmSignUp(token)) ?? "confirmed");
  };

  if (state === "expired") {
    return (
      <>
        <p role="status">{t.confirm_expired}</p>
        <EmailSignUp />
      </>
    );
  }
  return (
    <div role="status">
      {state === "confirmed" ? (
        <p>{t.confirmed}</p>
      ) : (
        <>
          <p>{t.confirm_text}</p>
          <div className="email-list">
            <button
              type="button"
              disabled={state === "sending"}
              onClick={() => void confirm()}
            >
              {t.confirm_button}
            </button>
            <p className="email-list-message">
              {state === "ready" || state === "sending"
                ? ""
                : t[`form_${state}`]}
            </p>
          </div>
        </>
      )}
    </div>
  );
}

/** /free-games/email: the sign-up form, and the page the confirmation email links to. */
function EmailListPage() {
  const { text } = useLanguage();
  const t = text.EMAIL_LIST;
  // Read after the first render: the prerendered page doesn't know the hash
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => setToken(confirmToken(window.location.hash)), []);

  return (
    <>
      <RouteMeta path={EMAIL_LIST_PATH} />
      <BackArrow />
      <main className="privacy email-list-page">
        <h1>{t.title}</h1>
        {token ? (
          <ConfirmSignUp token={token} />
        ) : (
          <>
            <p>{t.lead}</p>
            <EmailSignUp />
          </>
        )}
        <p>
          <LocalLink to="/free-games">{t.see_list}</LocalLink>
        </p>
      </main>
      <Footer />
    </>
  );
}

export default EmailListPage;
