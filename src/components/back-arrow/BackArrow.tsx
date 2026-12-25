import { useLocation, useNavigate } from "react-router-dom";
import "./BackArrow.css";
import React from "react";

import { useLanguage } from "../../context/LanguageContext";
import { localizedPath } from "../../helpers/localizedPaths";

function BackArrow() {
  const navigate = useNavigate();
  const location = useLocation();
  const { language, text } = useLanguage();

  const handleBackClick = () => {
    if (location.key === "default") {
      void navigate(localizedPath("/", language));
    } else {
      void navigate(-1);
    }
  };

  return (
    <div>
      <div className="left-arrow-button" onClick={handleBackClick}>
        <img
          className="left-arrow"
          src={`${import.meta.env.PUBLIC_URL ?? ""}/assets/svgs/left-arrow.svg`}
          alt={text.GENERAL.back}
        />
      </div>
    </div>
  );
}
export default BackArrow;
