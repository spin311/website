import "./ExtensionPage.css";
import React, { ReactNode } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import parse, { domToReact, Element } from "html-react-parser";
import {
  faAddressBook,
  faArrowLeft,
  faDonate,
  faHouse,
} from "@fortawesome/free-solid-svg-icons";
import { faChrome } from "@fortawesome/free-brands-svg-icons/faChrome";
import { faFirefoxBrowser } from "@fortawesome/free-brands-svg-icons/faFirefoxBrowser";
import { faGithub } from "@fortawesome/free-brands-svg-icons/faGithub";
import RouteMeta from "../../../seo/RouteMeta";

import { useLanguage } from "../../../context/LanguageContext";
import { Link, Section } from "../../../types/ComponentTypes";
import SidebarMenu from "../../sidebar-menu/SidebarMenu";
import Header from "../../header/Header";
import Contact from "../../footer/contact/Contact";
import Footer from "../../footer/Footer";
import Donate from "../donate/Donate";
import { ExtensionInfo, extensionDonateSource } from "../extensionInfo";
import WelcomeView, { WelcomeConfig } from "./WelcomeView";

type ExtensionPageProps = {
  extension: ExtensionInfo;
  icon: { src: string; srcSet?: string; alt: string };
  /** Sidebar entries for the page's own sections, between Home and Donate. */
  sections: Section[];
  /** What the install-time view (?welcome=1) shows. */
  welcome: WelcomeConfig;
  children: ReactNode;
};

/** Shared frame of an extension page: sidebar, header with store links, donate, contact. */
function ExtensionPage({
  extension,
  icon,
  sections,
  welcome,
  children,
}: ExtensionPageProps) {
  const { text } = useLanguage();
  const [searchParams] = useSearchParams();
  const navSections: Section[] = [
    {
      id: "back",
      icon: faArrowLeft,
      text: text.GENERAL.back,
      link: true,
      href: "/",
    },
    { id: "home", icon: faHouse, text: text.GENERAL.home },
    ...sections,
    { id: "donate", icon: faDonate, text: text.GENERAL.donate },
    { id: "contact", icon: faAddressBook, text: text.CONTACT.contact },
  ];
  const links: Link[] = [
    {
      href: extension.chromeUrl,
      text: text.EXTENSION.add_chrome,
      icon: faChrome,
      link: true,
      internal: false,
    },
    {
      href: extension.firefoxUrl,
      text: text.EXTENSION.add_firefox,
      icon: faFirefoxBrowser,
      link: true,
      internal: false,
    },
    {
      href: extension.githubUrl,
      text: "GitHub",
      icon: faGithub,
      link: true,
      internal: false,
    },
  ];

  // Any non-empty value counts; the extensions send welcome=1 on install.
  if (searchParams.get("welcome")) {
    return (
      <>
        <RouteMeta path={extension.page} />
        <WelcomeView extension={extension} icon={icon} welcome={welcome} />
      </>
    );
  }

  return (
    <>
      <RouteMeta path={extension.page} />
      <div className="App">
        <SidebarMenu classes="SidebarMenu" sections={navSections} />
        <div className="Content extension-page">
          <Header
            title={{ text: extension.name, class: "md-text" }}
            tagline={
              <p className="header-byline">
                {parse(text.HEADER.byline, {
                  replace: (node) =>
                    node instanceof Element && node.name === "a" ? (
                      <RouterLink to="/">
                        {domToReact(node.children as never)}
                      </RouterLink>
                    ) : undefined,
                })}
              </p>
            }
            links={links}
            image={icon}
          />
          {children}
          <Donate source={extensionDonateSource(extension)} />
          <Contact />
          <Footer />
        </div>
      </div>
    </>
  );
}

export default ExtensionPage;
