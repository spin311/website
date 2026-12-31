import "./PhoneInstall.css";
import React, { useState } from "react";

import { useLanguage } from "../../../context/LanguageContext";
import { localizedPath } from "../../../helpers/localizedPaths";
import { Phone, computerLink } from "../../../helpers/phone";
import { ExtensionInfo } from "../extensionInfo";

type PhoneInstallProps = {
  extension: ExtensionInfo;
  phone: Phone;
  /** The Firefox link with another page's tag. */
  firefoxUrl?: string;
};

/** What a phone shows in place of the store buttons, because an extension installs on a computer. */
function PhoneInstall({
  extension,
  phone,
  firefoxUrl = extension.firefoxUrl,
}: PhoneInstallProps) {
  const { language, text } = useLanguage();
  const [status, setStatus] = useState("");
  const { origin, host } = window.location;
  const path = localizedPath(extension.page, language);
  const url = computerLink(origin, path);
  const canShare = typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus(text.EXTENSION.phone_copied);
    } catch {
      // Browsers inside apps may refuse; the address is on the page to copy by hand
      setStatus(text.EXTENSION.phone_copy_failed);
    }
  };

  const send = async () => {
    if (!canShare) {
      await copy();
      return;
    }
    try {
      await navigator.share({ title: extension.name, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        await copy();
      }
    }
  };

  return (
    <div className="phone-install">
      <p>{text.EXTENSION.phone_lead}</p>
      <button
        type="button"
        className="phone-install-send"
        onClick={() => void send()}
      >
        {canShare ? text.EXTENSION.phone_send : text.EXTENSION.phone_copy}
      </button>
      <p className="phone-install-status" role="status">
        {status}
      </p>
      <p>
        {text.EXTENSION.phone_address}{" "}
        <span className="phone-install-address">
          {host}
          {path}
        </span>
      </p>
      {phone === "android" && (
        <p>
          {text.EXTENSION.phone_android}{" "}
          <a href={firefoxUrl} target="_blank" rel="noopener noreferrer">
            {text.EXTENSION.phone_android_link}
          </a>
        </p>
      )}
    </div>
  );
}

export default PhoneInstall;
