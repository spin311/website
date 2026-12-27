import { faGithub } from "@fortawesome/free-brands-svg-icons/faGithub";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";

import { useLanguage } from "../../context/LanguageContext";
import LocalLink from "../local-link/LocalLink";
import "./Footer.css";

function Footer() {
  const { text } = useLanguage();
  return (
    <footer>
      <p className="footer">
        {" "}
        <span>{text.GENERAL.made_with} </span>
        <a
          href="https://github.com/spin311/website"
          target="_blank"
          rel="noopener noreferrer"
          className="ghLink"
        >
          {text.GENERAL.gh_code} <FontAwesomeIcon icon={faGithub} />
        </a>
        <LocalLink to="/privacy">{text.GENERAL.privacy}</LocalLink>
        <LocalLink to="/sponsors">{text.GENERAL.sponsorship}</LocalLink>
      </p>
    </footer>
  );
}
export default Footer;
