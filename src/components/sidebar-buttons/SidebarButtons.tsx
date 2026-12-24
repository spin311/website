import "./SidebarButtons.css";
import { Tooltip } from "react-tooltip";
import { useLocation } from "react-router-dom";
import React from "react";

import { useTheme } from "../../context/ThemeContext";
import { useLanguage } from "../../context/LanguageContext";
import LanguageSelect from "./LanguageSelect";

// The uninstall form and the privacy policies keep only the language menu
const NO_THEME_BUTTON = /uninstall|privacy/;

function SidebarButtons() {
  const { darkMode, toggleTheme } = useTheme();
  const { text } = useLanguage();
  const { pathname } = useLocation();

  const darkModeImage = darkMode
    ? `${import.meta.env.PUBLIC_URL ?? ""}/assets/images/dark-mode.webp`
    : `${import.meta.env.PUBLIC_URL ?? ""}/assets/images/light-mode.webp`;
  const darkModeTooltip = darkMode
    ? text.GENERAL.toggle_lightMode
    : text.GENERAL.toggle_darkMode;
  return (
    <div className="sidebar-buttons">
      <LanguageSelect />
      {!NO_THEME_BUTTON.test(pathname) && (
        <>
          <button
            type="button"
            id="darkmode-btn"
            className="sidebar-button"
            onClick={toggleTheme}
            aria-label={darkModeTooltip}
            data-tooltip-id="darkMode-btn-tooltip"
            data-tooltip-content={darkModeTooltip}
            data-tooltip-place="left"
          >
            <img className="darkmode-btn" src={darkModeImage} alt="" />
          </button>
          <Tooltip id="darkMode-btn-tooltip" />
        </>
      )}
    </div>
  );
}
export default SidebarButtons;
