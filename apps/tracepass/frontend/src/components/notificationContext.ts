import { createContext, useContext } from "react";

export type NotificationTone = "success" | "error" | "info";
export type PublishNotification = (message: string, tone?: NotificationTone) => void;

export const NotificationContext = createContext<PublishNotification>(() => {});

export function useNotify() {
  return useContext(NotificationContext);
}
