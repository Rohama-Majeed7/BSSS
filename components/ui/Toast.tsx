"use client";

import React from "react";
import Icon from "./Icon";

interface ToastProps {
  message: string;
  isVisible: boolean;
  type?: "success" | "error" | "warning" | "info";
}

export const Toast: React.FC<ToastProps> = ({ message, isVisible, type = "success" }) => {
  if (!isVisible) return null;

  const styles = {
    success: {
      wrapper: "bg-[#172554] border-slate-700",
      iconName: "check-circle" as const,
      iconColor: "text-green-400",
    },
    error: {
      wrapper: "bg-red-950 border-red-800",
      iconName: "alert" as const,
      iconColor: "text-red-300",
    },
    warning: {
      wrapper: "bg-amber-950 border-amber-800",
      iconName: "warning" as const,
      iconColor: "text-amber-300",
    },
    info: {
      wrapper: "bg-slate-900 border-slate-700",
      iconName: "info" as const,
      iconColor: "text-blue-300",
    },
  }[type];

  return (
    <div
      className={`fixed bottom-4 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-5 z-[110] sm:max-w-sm ${styles.wrapper} text-white px-4 py-3 rounded-xl shadow-lg border flex items-start gap-2.5 transition-all`}
      role="alert"
      aria-live="assertive"
    >
      <Icon name={styles.iconName} className={`w-4 h-4 mt-0.5 flex-shrink-0 ${styles.iconColor}`} />
      <span className="text-xs sm:text-sm font-medium leading-snug">{message}</span>
    </div>
  );
};

export default Toast;
