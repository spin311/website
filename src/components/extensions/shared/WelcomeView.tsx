import "../donate/Donate.css";
import "./WelcomeView.css";
import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHeart } from "@fortawesome/free-solid-svg-icons";

import { useLanguage } from "../../../context/LanguageContext";
import Header from "../../header/Header";
import Footer from "../../footer/Footer";
import { ExtensionInfo } from "../extensionInfo";
import TranslatedList from "./TranslatedList";

export type WelcomeConfig = {
  /** Translation group holding the extension's setup steps. */
  group: string;
  /** Keys of the steps a new user still has to do, in order. */
  stepKeys: string[];
  /** GitHub repo name, used as the donate link's `src` tag. */
  repo: string;
};

type WelcomeViewProps = {
  extension: ExtensionInfo;
  icon: { src: string; srcSet?: string; alt: string };
  welcome: WelcomeConfig;
};

/** Short page for new users: the setup steps, a donate card and a link to the full page. */
function WelcomeView({ extension, icon, welcome }: WelcomeViewProps) {
  const { text } = useLanguage();

  // The prerendered page may have been scrolled by a #hash before this view replaced it.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="App">
      <div className="Content extension-page welcome-view">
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
        <section className="welcome-support">
          <div className="welcome-card">
            <h3>{text.EXTENSION.welcome_support_title}</h3>
            <p>{text[welcome.group].welcome_support_text}</p>
            <p>{text.EXTENSION.welcome_support_readme}</p>
            <Link
              className="donate-button donate-button-sponsor"
              to={`/donate?src=${welcome.repo}-welcome`}
            >
              <FontAwesomeIcon icon={faHeart} />
              {text.GENERAL.donate}
            </Link>
          </div>
          <p>
            <Link to={extension.page}>{text.EXTENSION.welcome_full_page}</Link>
          </p>
        </section>
        <Footer />
      </div>
    </div>
  );
}

export default WelcomeView;
