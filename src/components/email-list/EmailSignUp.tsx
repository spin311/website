import "./EmailList.css";
import React, { FormEvent, useId, useState } from "react";

import { useLanguage } from "../../context/LanguageContext";
import { parseWithInternalLinks } from "../../helpers/parseInternalLinks";
import { EmailListError, signUp } from "./emailListApi";

/** The form for the weekly free games email. The page around it gives the heading. */
function EmailSignUp() {
  const { text } = useLanguage();
  const t = text.EMAIL_LIST;
  const inputId = useId();
  const [email, setEmail] = useState("");
  const [projects, setProjects] = useState(false);
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<
    "ready" | "sending" | "sent" | EmailListError
  >("ready");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setState("sending");
    setState((await signUp(email, projects, website)) ?? "sent");
  };

  const hasError = state === "invalid_email";
  const message =
    state === "ready" || state === "sending" ? "" : t[`form_${state}`];

  return (
    <form className="email-list" onSubmit={(event) => void submit(event)}>
      <label htmlFor={inputId}>{t.label}</label>
      <div className="email-list-row">
        <input
          id={inputId}
          type="email"
          name="email"
          autoComplete="email"
          required
          maxLength={254}
          value={email}
          aria-invalid={hasError}
          aria-describedby={`${inputId}-message`}
          onChange={(event) => setEmail(event.target.value)}
        />
        <button type="submit" disabled={state === "sending"}>
          {t.button}
        </button>
      </div>
      <label className="email-list-choice">
        <input
          type="checkbox"
          name="projects"
          checked={projects}
          onChange={(event) => {
            setProjects(event.target.checked);
            // The last answer was about the other choice
            setState("ready");
          }}
        />
        <span>{t.projects}</span>
      </label>
      <input
        className="email-list-website"
        type="text"
        name="website"
        aria-hidden="true"
        tabIndex={-1}
        autoComplete="off"
        value={website}
        onChange={(event) => setWebsite(event.target.value)}
      />
      <p id={`${inputId}-message`} className="email-list-message" role="status">
        {message}
      </p>
      <p className="email-list-note">{parseWithInternalLinks(t.note)}</p>
    </form>
  );
}

export default EmailSignUp;
