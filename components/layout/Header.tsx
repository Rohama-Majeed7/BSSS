"use client";

import React from "react";
import { signOut } from "next-auth/react";
import Icon from "../ui/Icon";
import { SCHOOL_INFO } from "@/lib/constants";
import { usePwa } from "../providers/PwaProvider";

interface HeaderProps {
  pageTitle: string;
  onExportExcel: () => void;
  onPrintRegisters: () => void;
  onAdmitStudent: () => void;
  onToggleMobileMenu?: () => void;
  customLogo?: string;
}

export const Header: React.FC<HeaderProps> = ({
  pageTitle,
  onExportExcel,
  onPrintRegisters,
  onAdmitStudent,
  onToggleMobileMenu,
  customLogo,
}) => {
  const { isInstallable, isInstalled, promptInstall, mounted } = usePwa();

  return (
    <header className="bg-white border-b border-[#E2E8F0] px-3 sm:px-6 lg:px-8 min-h-14 sm:h-16 py-2 sm:py-0 flex justify-between items-center gap-2 sm:gap-3 sticky top-0 z-20 w-full flex-shrink-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        {/* Mobile & Tablet Hamburger Button */}
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="lg:hidden w-9 h-9 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] flex-shrink-0 inline-flex items-center justify-center transition touch-manipulation"
            aria-label="Toggle Navigation"
          >
            <Icon name="menu" className="w-4 h-4" />
          </button>
        )}

        <div className="hidden sm:flex lg:hidden w-8 h-8 rounded-full bg-white border border-[#E2E8F0] p-0.5 overflow-hidden flex-shrink-0 items-center justify-center">
          <img src={customLogo || "/logo.png"} alt="Logo" className="w-full h-full object-cover rounded-full" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm sm:text-base lg:text-lg font-semibold text-[#0F172A] leading-tight tracking-tight truncate">
            {pageTitle}
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
        {mounted && isInstallable && !isInstalled && (
          <button
            type="button"
            onClick={promptInstall}
            className="hidden lg:inline-flex items-center justify-center gap-1.5 bg-[#EFF6FF] hover:bg-blue-100 text-[#2563EB] border border-blue-200 text-xs font-medium h-9 px-3 rounded-lg transition touch-manipulation"
            title="Install Bright Stars SMS as an App"
            aria-label="Install App"
          >
            <Icon name="download" className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Install App</span>
          </button>
        )}

        <button
          type="button"
          onClick={onExportExcel}
          className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-[#F8FAFC] text-[#0F172A] border border-[#E2E8F0] text-xs font-medium h-9 w-9 sm:w-auto sm:px-3 rounded-lg shadow-xs transition touch-manipulation"
          title="Export Excel"
          aria-label="Export Excel"
        >
          <Icon name="excel" className="w-3.5 h-3.5 text-[#16A34A] flex-shrink-0" />
          <span className="hidden md:inline">Export Excel</span>
          <span className="hidden sm:inline md:hidden">Excel</span>
        </button>

        <button
          type="button"
          onClick={onPrintRegisters}
          className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-[#F8FAFC] text-[#0F172A] border border-[#E2E8F0] text-xs font-medium h-9 w-9 sm:w-auto sm:px-3 rounded-lg shadow-xs transition touch-manipulation"
          title="Print Registers"
          aria-label="Print Registers"
        >
          <Icon name="print" className="w-3.5 h-3.5 text-[#64748B] flex-shrink-0" />
          <span className="hidden md:inline">Print Registers</span>
          <span className="hidden sm:inline md:hidden">Print</span>
        </button>

        <button
          type="button"
          onClick={onAdmitStudent}
          className="hidden lg:inline-flex items-center justify-center gap-1.5 bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-medium h-9 px-3.5 rounded-lg shadow-xs transition touch-manipulation"
        >
          <Icon name="plus" className="w-3.5 h-3.5 flex-shrink-0" />
          <span>Admit</span>
        </button>

        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-red-50 text-[#64748B] hover:text-[#DC2626] border border-[#E2E8F0] hover:border-red-200 text-xs font-medium h-9 w-9 sm:w-auto sm:px-3 rounded-lg transition touch-manipulation"
          title="Sign Out"
          aria-label="Logout"
        >
          <Icon name="logout" className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};

export default Header;
