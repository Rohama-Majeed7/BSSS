"use client";

import React from "react";
import Icon from "@/components/ui/Icon";

interface DocModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  onPrint: () => void;
  onSavePdf?: () => void;
  extraLeftButton?: React.ReactNode;
  children: React.ReactNode;
}

export const DocModal: React.FC<DocModalProps> = ({
  isOpen,
  onClose,
  title,
  onPrint,
  onSavePdf,
  extraLeftButton,
  children,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-4xl w-full p-3.5 sm:p-6 shadow-xl border border-[#E2E8F0] my-auto sm:my-4 max-h-[94dvh] flex flex-col justify-between min-w-0">
        {/* Header */}
        <div className="flex justify-between items-center pb-3 border-b border-[#E2E8F0] gap-2">
          <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Preview"
            className="text-[#64748B] hover:text-[#0F172A] p-1.5 rounded-lg hover:bg-slate-100 transition inline-flex items-center justify-center flex-shrink-0"
          >
            <Icon name="close" className="w-4 h-4" />
          </button>
        </div>

        {/* Document Content Viewport */}
        <div className="py-3 sm:py-4 overflow-y-auto overflow-x-auto w-full min-w-0">
          <div className="min-w-0 w-full flex justify-center">{children}</div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center pt-3 border-t border-[#E2E8F0] gap-2">
          <div className="flex flex-wrap">{extraLeftButton}</div>
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-medium text-xs touch-manipulation"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onSavePdf || onPrint}
              className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg bg-[#16A34A] hover:bg-green-700 text-white font-medium text-xs shadow-xs transition flex items-center justify-center gap-1.5 touch-manipulation"
            >
              <Icon name="download" className="w-3.5 h-3.5" />
              <span>Save as PDF</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs shadow-xs transition flex items-center justify-center gap-1.5 touch-manipulation"
            >
              <Icon name="print" className="w-3.5 h-3.5" />
              <span>Print Document (A4)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DocModal;
