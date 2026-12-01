"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Icon from "../ui/Icon";

interface PwaContextType {
  isInstallable: boolean;
  isInstalled: boolean;
  isOnline: boolean;
  promptInstall: () => Promise<void>;
  showIosGuide: boolean;
  setShowIosGuide: (show: boolean) => void;
  mounted: boolean;
}

const PwaContext = createContext<PwaContextType>({
  isInstallable: false,
  isInstalled: false,
  isOnline: true,
  promptInstall: async () => { },
  showIosGuide: false,
  setShowIosGuide: () => { },
  mounted: false,
});

export const usePwa = () => useContext(PwaContext);

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export const PwaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [showBanner, setShowBanner] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    // 1. Initial connectivity status
    if (typeof window !== "undefined") {
      setIsOnline(navigator.onLine);
      const handleOnline = () => setIsOnline(true);
      const handleOffline = () => setIsOnline(false);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);

      // Check if running in standalone mode (already installed)
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as any).standalone === true ||
        document.referrer.includes("android-app://");

      setIsInstalled(isStandalone);

      // Detect iOS devices
      const userAgent = window.navigator.userAgent.toLowerCase();
      const isIosDevice = /iphone|ipad|ipod/.test(userAgent) && !(window as any).MSStream;
      setIsIos(isIosDevice);

      // Check banner dismissal from storage
      const dismissed = localStorage.getItem("bss_pwa_banner_dismissed");

      // 2. Capture native beforeinstallprompt (Chrome / Edge / Android)
      const handleBeforeInstall = (e: Event) => {
        e.preventDefault();
        const installEvent = e as BeforeInstallPromptEvent;
        setDeferredPrompt(installEvent);
        setIsInstallable(true);
        if (!dismissed && !isStandalone) {
          setShowBanner(true);
        }
      };

      window.addEventListener("beforeinstallprompt", handleBeforeInstall);

      // 3. Capture appinstalled event
      const handleAppInstalled = () => {
        setIsInstalled(true);
        setIsInstallable(false);
        setShowBanner(false);
        setDeferredPrompt(null);
      };

      window.addEventListener("appinstalled", handleAppInstalled);

      // 4. Register Service Worker only in production; clear stale dev SW/caches in development
      if ("serviceWorker" in navigator && process.env.NODE_ENV !== "test") {
        if (process.env.NODE_ENV === "production") {
          navigator.serviceWorker
            .register("/sw.js", { scope: "/" })
            .then((registration) => {
              registration.onupdatefound = () => {
                const installingWorker = registration.installing;
                if (installingWorker) {
                  installingWorker.onstatechange = () => {
                    if (installingWorker.state === "installed" && navigator.serviceWorker.controller) {
                      console.log("[PWA] New version available.");
                    }
                  };
                }
              };
            })
            .catch((err) => {
              console.warn("[PWA] ServiceWorker registration skipped or failed:", err);
            });
        } else {
          navigator.serviceWorker.getRegistrations().then((registrations) => {
            registrations.forEach((reg) => reg.unregister());
          });
          if ("caches" in window) {
            caches.keys().then((keys) => {
              keys.forEach((key) => {
                if (key.startsWith("bss-sms-")) caches.delete(key);
              });
            });
          }
        }
      }

      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
        window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
        window.removeEventListener("appinstalled", handleAppInstalled);
      };
    }
  }, []);

  const promptInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
        setShowBanner(false);
      }
      setDeferredPrompt(null);
      setIsInstallable(false);
    } else if (isIos && !isInstalled) {
      setShowIosGuide(true);
    }
  };

  const dismissBanner = () => {
    setShowBanner(false);
    localStorage.setItem("bss_pwa_banner_dismissed", "true");
  };

  return (
    <PwaContext.Provider
      value={{
        isInstallable,
        isInstalled,
        isOnline,
        promptInstall,
        showIosGuide,
        setShowIosGuide,
        mounted,
      }}
    >
      {children}

      {/* Offline Toast Notification (Only rendered after client mounted to prevent hydration mismatch) */}
      {mounted && !isOnline && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 bg-[#0F172A] text-white p-3.5 rounded-xl shadow-lg border border-red-800/60 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom duration-200">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#DC2626] flex-shrink-0"></span>
            <div>
              <p className="text-xs font-semibold leading-tight">Working in Offline Mode</p>
              <p className="text-[11px] text-slate-300">Database changes are disabled while disconnected.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="text-[11px] font-medium bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg text-white transition"
          >
            Reconnect
          </button>
        </div>
      )}

      {/* Non-intrusive Install App Banner (Desktop & Mobile Chrome/Edge/Samsung) */}
      {mounted && showBanner && isInstallable && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-md z-40 bg-[#172554] text-white p-3.5 rounded-xl shadow-lg border border-[#2563EB]/40 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom duration-300">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0">
              <span className="text-[10px] font-semibold text-white">BSS</span>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-white leading-tight">Install Bright Stars SMS</h4>
              <p className="text-[11px] text-slate-300 mt-0.5">Quick home screen launch &amp; fullscreen view</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={promptInstall}
              className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-xs px-3 py-1.5 rounded-lg transition touch-manipulation flex items-center gap-1.5"
            >
              <Icon name="download" className="w-3.5 h-3.5" />
              <span>Install</span>
            </button>
            <button
              type="button"
              onClick={dismissBanner}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition"
              aria-label="Dismiss banner"
            >
              <Icon name="close" className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* iOS Safari 'Add to Home Screen' Instructions Modal */}
      {mounted && showIosGuide && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 text-center space-y-4 shadow-xl border border-[#E2E8F0] animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-lg bg-[#172554] text-white mx-auto flex items-center justify-center font-semibold text-base">
              BSS
            </div>
            <div>
              <h3 className="font-semibold text-base text-[#0F172A]">Install on iPhone / iPad</h3>
              <p className="text-xs text-[#64748B] mt-1">
                Install Bright Stars SMS as a standalone app on your iOS device:
              </p>
            </div>

            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-4 text-left text-xs space-y-3 text-[#334155]">
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#172554] text-white font-semibold flex items-center justify-center text-[10px] flex-shrink-0">
                  1
                </span>
                <p>
                  Tap the <strong>Share</strong> button{" "}
                  <span className="inline-flex items-center px-1.5 py-0.5 bg-[#E2E8F0] rounded text-[#0F172A] align-middle">
                    <Icon name="share" className="w-3 h-3" />
                  </span>{" "}
                  in Safari&apos;s bottom toolbar.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#172554] text-white font-semibold flex items-center justify-center text-[10px] flex-shrink-0">
                  2
                </span>
                <p>
                  Scroll down and tap <strong>&quot;Add to Home Screen&quot;</strong>{" "}
                  <span className="inline-flex items-center px-1.5 py-0.5 bg-[#E2E8F0] rounded text-[#0F172A] align-middle">
                    <Icon name="plus-square" className="w-3 h-3" />
                  </span>
                  .
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#172554] text-white font-semibold flex items-center justify-center text-[10px] flex-shrink-0">
                  3
                </span>
                <p>
                  Tap <strong>Add</strong> in the top-right corner to launch like a native app.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full h-9 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-xs rounded-lg transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
};

export default PwaProvider;
