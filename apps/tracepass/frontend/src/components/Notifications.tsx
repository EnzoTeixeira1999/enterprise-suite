import { t } from "../i18n";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import PartyIcon from "../operations/parties/PartyIcon";
import { NotificationContext, useNotify, type NotificationTone, type PublishNotification } from "./notificationContext";
import "./notifications.css";

type Alert = { id: number; message: string; tone: NotificationTone };

const duration = 2000;
const icons = { success: "check", error: "warning", info: "info" } as const;

export function FeedbackToast({ message, tone }: { message: string; tone?: NotificationTone }) {
  const notify = useNotify();
  useEffect(() => { if (message) notify(message, tone); }, [message, tone, notify]);
  return null;
}

export function Notifications({ children }: { children: ReactNode }) {
  const [alert, setAlert] = useState<Alert>();
  const [host, setHost] = useState<HTMLElement>(document.body);
  const serial = useRef(0);
  const popup = useRef<HTMLDivElement>(null);

  const notify = useCallback<PublishNotification>((message, tone = "info") => {
    setAlert({ id: ++serial.current, message, tone });
  }, []);

  useLayoutEffect(() => {
    const target = document.querySelector<HTMLDialogElement>("dialog[open]") ?? document.body;
    if (target !== host) {
      setHost(target);
      return;
    }
    const node = popup.current;
    if (!alert || !node?.isConnected || typeof node.showPopover !== "function") return;
    node.showPopover();
    return () => { if (node.isConnected) node.hidePopover(); };
  }, [alert, host]);

  useEffect(() => {
    if (!alert) return;
    const timer = window.setTimeout(() => setAlert(undefined), duration);
    return () => window.clearTimeout(timer);
  }, [alert]);

  return <NotificationContext.Provider value={notify}>
    {children}
    {alert && createPortal(<div ref={popup} className="trace-toast" popover="manual" data-tone={alert.tone}
      role={alert.tone === "error" ? "alert" : "status"} aria-atomic="true">
      <span className="trace-toast-icon"><PartyIcon name={icons[alert.tone]} /></span>
      <p>{t(alert.message)}</p>
      <span key={alert.id} className="trace-toast-timer" aria-hidden="true" />
    </div>, host)}
  </NotificationContext.Provider>;
}
