import { faGithub } from "@fortawesome/free-brands-svg-icons/faGithub";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";

import { useLanguage } from "../../context/LanguageContext";
import LocalLink from "../local-link/LocalLink";
import "./Footer.css";

function Footer() {
  const { text } = useLanguage();
  return (
    <footer className="footer">
      <a
        href="https://github.com/spin311/website"
        target="_blank"
        rel="noopener noreferrer"
        title={text.GENERAL.gh_code}
      >
        {text.GENERAL.made_with} <FontAwesomeIcon icon={faGithub} />
      </a>
      <div className="footer-links">
        <LocalLink to="/privacy">{text.GENERAL.privacy}</LocalLink>
        <LocalLink to="/sponsors">{text.GENERAL.sponsorship}</LocalLink>
      </div>
    </footer>
  );
}
export default Footer;
