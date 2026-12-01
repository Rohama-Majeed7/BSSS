"use client";

import React, { useRef } from "react";
import { signOut } from "next-auth/react";
import Icon from "../ui/Icon";
import { SCHOOL_INFO } from "@/lib/constants";
import { usePwa } from "../providers/PwaProvider";

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onAdmitClick: () => void;
  onBackupClick?: () => void;
  customLogo?: string;
  customSign?: string;
  onLogoUpload?: (dataUrl: string) => void;
  onSignUpload?: (dataUrl: string) => void;
  isSaved?: boolean;
  isOpenOnMobile?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  onBackupClick,
  customLogo,
  customSign,
  onLogoUpload,
  onSignUpload,
  isSaved = true,
  isOpenOnMobile = false,
  onCloseMobile,
}) => {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const signInputRef = useRef<HTMLInputElement>(null);
  const { isInstallable, isInstalled, promptInstall, mounted } = usePwa();

  const handleFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    callback?: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file || !callback) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target?.result as string;
      if (url) callback(url);
    };
    reader.readAsDataURL(file);
  };

  const navItems = [
    { id: "dashboard", label: "Dashboard", ico: "dashboard" },
    { id: "students", label: "Students ", ico: "students" },
    { id: "attendance", label: "Daily Attendance", ico: "attendance" },
    { id: "fees", label: "Fees & Receipts", ico: "fees" },
    { id: "results", label: "Exams & Result Cards", ico: "results" },
    { id: "idcards", label: "ID Card Studio", ico: "idcard" },
    { id: "slc", label: "Leaving Cert (SLC)", ico: "cert" },
    { id: "staff", label: "Faculty & Payroll", ico: "staff" },
    { id: "excelhub", label: "Excel & Print Hub", ico: "excel", special: true },
  ];

  return (
    <>
      {/* Mobile/Tablet Slide-Out Backdrop */}
      <div
        onClick={onCloseMobile}
        aria-hidden={!isOpenOnMobile}
        className={`fixed inset-0 bg-slate-900/50 z-30 lg:hidden backdrop-blur-[2px] transition-opacity duration-200 ${isOpenOnMobile
          ? "opacity-100 visible pointer-events-auto"
          : "opacity-0 invisible pointer-events-none"
          }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 w-[280px] max-w-[85vw] sm:w-72 lg:static lg:w-64 lg:max-w-none bg-[#172554] text-white flex flex-col justify-between border-r border-slate-800/40 flex-shrink-0 z-40 overflow-y-auto lg:h-dvh lg:sticky lg:top-0 transform transition-transform duration-200 ease-out ${isOpenOnMobile
          ? "translate-x-0 visible shadow-2xl pointer-events-auto"
          : "-translate-x-full invisible pointer-events-none lg:visible lg:pointer-events-auto lg:translate-x-0"
          }`}
      >
        <div>
          {/* School Crest & Header */}
          <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white p-0.5 border border-white/25 shadow-xs flex-shrink-0 overflow-hidden flex items-center justify-center">
                <img src={customLogo || "/logo.png"} alt="Logo" className="w-full h-full object-cover rounded-full" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xs font-semibold tracking-tight text-white leading-snug truncate">
                  {SCHOOL_INFO.name}
                </h1>
                <p className="text-[11px] text-slate-300 font-normal truncate">
                  EMIS: {SCHOOL_INFO.emis}
                </p>
              </div>
            </div>

            {/* Mobile/Tablet close button */}
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close Navigation"
                className="lg:hidden w-9 h-9 rounded-lg bg-white/10 text-white hover:bg-white/20 inline-flex items-center justify-center transition touch-manipulation flex-shrink-0"
              >
                <Icon name="close" className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Navigation Menu */}
          <nav className="p-3 space-y-1 text-[13px] font-medium">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const btnClass = isActive
                ? "bg-[#2563EB] text-white font-semibold shadow-xs"
                : "text-slate-300 hover:bg-white/10 hover:text-white";

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onTabChange(item.id);
                    if (onCloseMobile) onCloseMobile();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 lg:py-2 min-h-[42px] lg:min-h-[38px] rounded-lg transition touch-manipulation text-left ${item.special ? "mt-2" : ""
                    } ${btnClass}`}
                >
                  <Icon
                    name={item.ico}
                    className={`w-4 h-4 flex-shrink-0 ${isActive ? "text-white" : "text-slate-400"
                      }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Smaller-screen PWA Install CTA */}
        {mounted && isInstallable && !isInstalled && (
          <div className="p-3 border-t border-white/10 lg:hidden">
            <button
              type="button"
              onClick={() => {
                promptInstall();
                if (onCloseMobile) onCloseMobile();
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 min-h-[42px] rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition touch-manipulation"
            >
              <Icon name="download" className="w-4 h-4 flex-shrink-0" />
              <span>Install App</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
};

export default Sidebar;
