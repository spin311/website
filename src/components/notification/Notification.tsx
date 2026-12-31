import React, { useEffect } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCircleCheck,
  faCircleExclamation,
  faCircleInfo,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";

import "./Notification.css";
import { useLanguage } from "../../context/LanguageContext";
import { NotificationMessage } from "../../types/ComponentTypes";

type NotificationProps = {
  notificationMessage: NotificationMessage;
  onClose: (id: string) => void;
};

const CLOSE_TIMEOUT = 10000;

const ICONS = {
  success: faCircleCheck,
  error: faCircleExclamation,
  info: faCircleInfo,
};

function Notification({ notificationMessage, onClose }: NotificationProps) {
  const { text } = useLanguage();
  const { message, type, id } = notificationMessage;

  useEffect(() => {
    const timer = setTimeout(() => onClose(id), CLOSE_TIMEOUT);
    return () => clearTimeout(timer);
  }, [id, onClose]);

  return (
    <div className={`notification notification-${type}`}>
      <FontAwesomeIcon className="notification-icon" icon={ICONS[type]} />
      <p className="notification-text">{message}</p>
      <button
        type="button"
        className="notification-close"
        onClick={() => onClose(id)}
        aria-label={text.GENERAL.close}
      >
        <FontAwesomeIcon icon={faXmark} />
      </button>
    </div>
  );
}

export default Notification;
