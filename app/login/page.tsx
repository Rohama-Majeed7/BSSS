"use client";

import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { SCHOOL_INFO } from "@/lib/constants";
import Icon from "@/components/ui/Icon";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (res?.error) {
        setError(res.error);
        setIsLoading(false);
      } else if (res?.ok) {
        router.push("/");
        router.refresh();
      } else {
        setError("Invalid email/username or password. Please try again.");
        setIsLoading(false);
      }
    } catch (err: any) {
      setError("An unexpected error occurred during login. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] flex items-center justify-center p-3.5 sm:p-6 text-[#0F172A]">
      <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-[#E2E8F0] overflow-hidden">
        {/* Top Branding Banner */}
        <div className="bg-[#172554] text-white p-5 sm:p-7 text-center relative">
          <div className="w-16 h-16 rounded-full bg-white p-0.5 border border-white/25 mx-auto overflow-hidden shadow-sm flex items-center justify-center">
            <img
              src="/logo.png"
              alt="Bright Stars Science School Logo"
              className="w-full h-full object-cover rounded-full"
            />
          </div>
          <h1 className="text-base font-semibold tracking-tight mt-3 leading-snug">
            {SCHOOL_INFO.name}
          </h1>
          <p className="text-xs text-slate-300 mt-0.5">
            EMIS: {SCHOOL_INFO.emis}
          </p>
          <p className="font-urdu text-sm text-slate-200 mt-1">{SCHOOL_INFO.urduName}</p>
          <div className="mt-3 inline-block px-3 py-1 rounded-md bg-white/10 border border-white/20 text-white text-[10px] font-medium uppercase tracking-wider">
            Admin Portal Access
          </div>
        </div>

        {/* Login Form Body */}
        <div className="p-6 sm:p-7 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Sign In to Dashboard</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Enter your administrator credentials to manage school records.
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-medium flex items-center gap-2">
              <Icon name="alert" className="w-4 h-4 text-[#DC2626]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
            <div>
              <label className="block font-medium text-[#334155] mb-1.5 text-xs">
                Admin Email  *
              </label>
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder=""
                autoComplete="username"
                className="w-full h-10 px-3.5 rounded-lg border border-[#E2E8F0] text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="font-medium text-[#334155] text-xs">Password *</label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] text-[#2563EB] font-medium hover:underline inline-flex items-center gap-1"
                >
                  <Icon name={showPassword ? "eye-off" : "eye"} className="w-3.5 h-3.5" />
                  <span>{showPassword ? "Hide" : "Show"}</span>
                </button>
              </div>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
                className="w-full h-10 px-3.5 rounded-lg border border-[#E2E8F0] text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-sm shadow-xs transition disabled:opacity-60 flex items-center justify-center gap-2 touch-manipulation"
            >
              {isLoading ? (
                <>
                  <Icon name="loader" className="animate-spin h-4 w-4 text-white" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <span>Sign In to Dashboard</span>
              )}
            </button>
          </form>

          {/* Institutional Security Notice */}
          <div className="pt-4 border-t border-[#E2E8F0] text-center">
            <p className="text-[11px] text-[#64748B] inline-flex items-center justify-center gap-1.5">
              <Icon name="shield" className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Authorized personnel only • Protected by institutional credentials</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
