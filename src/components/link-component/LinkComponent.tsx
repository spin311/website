import React, { ReactNode } from "react";

import LocalLink from "../local-link/LocalLink";

type LinkComponentProps = {
  href: string;
  children: ReactNode;
  classList?: string;
  internal?: boolean;
};

function LinkComponent({
  href,
  children,
  classList = "",
  internal = true,
}: LinkComponentProps) {
  const isInternalLink = internal && href.startsWith("/");
  return (
    <>
      {isInternalLink ? (
        <LocalLink to={href} className={classList}>
          {children}
        </LocalLink>
      ) : (
        <a
          href={href}
          className={classList}
          target={"_blank"}
          rel="noopener noreferrer"
        >
          {children}
        </a>
      )}
    </>
  );
}

export default LinkComponent;
