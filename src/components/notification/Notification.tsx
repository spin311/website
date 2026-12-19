import React, { useEffect } from "react";

import "./Notification.css";
import { NotificationMessage } from "../../types/ComponentTypes";

type NotificationProps = {
  notificationMessage: NotificationMessage;
  onClose: (id: string) => void;
};

function Notification({ notificationMessage, onClose }: NotificationProps) {
  const { message, type, id } = notificationMessage;
  const CLOSE_TIMEOUT = 10000;
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(id);
    }, CLOSE_TIMEOUT);
    return () => clearTimeout(timer);
  }, [id, onClose]);

  const formatMessage = (message: string) => {
    return message.split("\n").map((item, index) => (
      <span key={index}>
        {item}
        <br />
      </span>
    ));
  };

  return (
    <div
      className={`notification ${type}`}
      role={type === "error" ? "alert" : "status"}
    >
      <button
        type="button"
        className="x-button"
        onClick={() => onClose(id)}
        aria-label="Dismiss notification"
      >
        <span aria-hidden="true">X</span>
      </button>
      <div className="content">
        <span
          className={`icon ${type === "success" ? "fa fa-check-circle" : type === "error" ? "fa fa-times-circle" : ""}`}
          aria-hidden="true"
        ></span>
        <p>{formatMessage(message)}</p>
      </div>
      <div className="progress-bar">
        <div className="progress"></div>
      </div>
    </div>
  );
}

export default Notification;
