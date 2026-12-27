import React from "react";
import { Link, type LinkProps } from "react-router-dom";

import { useLanguage } from "../../context/LanguageContext";
import { localizedPath } from "../../helpers/localizedPaths";

/** A link to a page of this site that keeps the visitor's language when the page has it. */
function LocalLink({ to, ...props }: LinkProps & { to: string }) {
  const { language } = useLanguage();
  return <Link {...props} to={localizedPath(to, language)} />;
}

export default LocalLink;
