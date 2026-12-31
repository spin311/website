import "./ExtensionPage.css";
import React, { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  faAddressBook,
  faArrowLeft,
  faDonate,
  faHouse,
} from "@fortawesome/free-solid-svg-icons";
import { faChrome } from "@fortawesome/free-brands-svg-icons/faChrome";
import { faFirefoxBrowser } from "@fortawesome/free-brands-svg-icons/faFirefoxBrowser";
import { faGithub } from "@fortawesome/free-brands-svg-icons/faGithub";
import { parseWithInternalLinks } from "../../../helpers/parseInternalLinks";
import RouteMeta from "../../../seo/RouteMeta";

import { useLanguage } from "../../../context/LanguageContext";
import usePhone from "../../../hooks/usePhone";
import { Link, Section } from "../../../types/ComponentTypes";
import SidebarMenu from "../../sidebar-menu/SidebarMenu";
import Header from "../../header/Header";
import Contact from "../../footer/contact/Contact";
import Footer from "../../footer/Footer";
import Donate from "../donate/Donate";
import { ExtensionInfo, extensionDonateSource } from "../extensionInfo";
import PhoneInstall from "./PhoneInstall";
import WelcomeView, { WelcomeConfig } from "./WelcomeView";

type ExtensionPageProps = {
  extension: ExtensionInfo;
  icon: { src: string; srcSet?: string; alt: string };
  /** Sidebar entries for the page's own sections, between Home and Donate. A page that lists
   *  a "donate" entry renders <Donate> itself, in that place. */
  sections: Section[];
  /** What the install-time view (?welcome=1) shows. */
  welcome: WelcomeConfig;
  /** Header links after the store and GitHub links. */
  extraLinks?: Link[];
  /** On a phone, offer to send the page to a computer in place of the store links. */
  hasPhoneInstall?: boolean;
  children: ReactNode;
};

export function donateSection(text: string): Section {
  return { id: "donate", icon: faDonate, text };
}

/** Shared frame of an extension page: sidebar, header with store links, donate, contact. */
function ExtensionPage({
  extension,
  icon,
  sections,
  welcome,
  extraLinks = [],
  hasPhoneInstall = false,
  children,
}: ExtensionPageProps) {
  const { text } = useLanguage();
  const [searchParams] = useSearchParams();
  const hasOwnDonate = sections.some((section) => section.id === "donate");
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
    ...(hasOwnDonate ? [] : [donateSection(text.GENERAL.donate)]),
    { id: "contact", icon: faAddressBook, text: text.CONTACT.contact },
  ];
  const phone = usePhone();
  const installPhone = hasPhoneInstall ? phone : null;
  const storeLinks: Link[] = [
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
  ];
  const links: Link[] = [
    ...(installPhone ? [] : storeLinks),
    {
      href: extension.githubUrl,
      text: "GitHub",
      icon: faGithub,
      link: true,
      internal: false,
    },
    ...extraLinks,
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
        <main className="Content extension-page">
          <Header
            title={{ text: extension.name, class: "md-text" }}
            tagline={
              <p className="header-byline">
                {parseWithInternalLinks(text.HEADER.byline)}
              </p>
            }
            install={
              installPhone && (
                <PhoneInstall extension={extension} phone={installPhone} />
              )
            }
            links={links}
            image={icon}
          />
          {children}
          {!hasOwnDonate && (
            <Donate source={extensionDonateSource(extension)} />
          )}
          <Contact />
          <Footer />
        </main>
      </div>
    </>
  );
}

export default ExtensionPage;
