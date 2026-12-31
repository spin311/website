import "../donate/Donate.css";
import "./WelcomeView.css";
import React, { ReactNode } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHeart } from "@fortawesome/free-solid-svg-icons";

import { useLanguage } from "../../../context/LanguageContext";
import Header from "../../header/Header";
import Footer from "../../footer/Footer";
import { ExtensionInfo } from "../extensionInfo";
import TranslatedList from "./TranslatedList";
import LocalLink from "../../local-link/LocalLink";

export type WelcomeConfig = {
  /** Translation group holding the extension's setup steps. */
  group: string;
  /** Keys of the steps a new user still has to do, in order. */
  stepKeys: string[];
  /** GitHub repo name, used as the donate link's `src` tag. */
  repo: string;
  /** Shown between the steps and the donate card. */
  afterSteps?: ReactNode;
};

type WelcomeViewProps = {
  extension: ExtensionInfo;
  icon: { src: string; srcSet?: string; alt: string };
  welcome: WelcomeConfig;
};

/** Short page for new users: the setup steps, a donate card and a link to the full page. */
function WelcomeView({ extension, icon, welcome }: WelcomeViewProps) {
  const { text } = useLanguage();

  return (
    <div className="App welcome-app">
      <main className="Content extension-page welcome-view">
        <Header
          title={{ text: extension.name, class: "md-text" }}
          links={[]}
          image={icon}
        />
        <section id="welcome">
          <h2>
            {text.EXTENSION.welcome_title.replace("{name}", extension.name)}
          </h2>
          <p className="ext-lead">{text.EXTENSION.welcome_lead}</p>
          <TranslatedList
            group={welcome.group}
            keys={welcome.stepKeys}
            ordered
            className="ext-steps"
          />
        </section>
        {welcome.afterSteps}
        <section className="welcome-support">
          <div className="welcome-card donate-card donate-sponsors">
            <h3>{text.EXTENSION.welcome_support_title}</h3>
            <p>{text[welcome.group].welcome_support_text}</p>
            <p>{text.EXTENSION.welcome_support_readme}</p>
            <LocalLink
              className="donate-button donate-button-sponsor"
              to={`/donate?src=${welcome.repo}-welcome`}
            >
              <FontAwesomeIcon icon={faHeart} />
              {text.GENERAL.donate}
            </LocalLink>
          </div>
          <p>
            <LocalLink to={extension.page}>
              {text.EXTENSION.welcome_full_page}
            </LocalLink>
          </p>
        </section>
        <Footer />
      </main>
    </div>
  );
}

export default WelcomeView;
