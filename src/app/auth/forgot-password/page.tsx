"use client";

import Link from "next/link";
import { useState } from "react";
import { Mail, CheckCircle2, ArrowLeft } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { NivoLogo } from "@/components/NivoLogo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      setError("Supabase environment variables are not configured yet.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${origin}/auth/callback?next=/auth/reset-password`,
      });
      if (resetError) throw resetError;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F8] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="inline-flex justify-center">
            <NivoLogo href="/" size="lg" />
          </div>
          <h1 className="text-2xl font-bold text-[#252525] mt-5">Reset your password</h1>
          <p className="text-sm text-[#777777] mt-1">
            Enter your email and we&apos;ll send a secure reset link
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-6 sm:p-8 shadow-sm">
          {sent ? (
            <div className="text-center space-y-4 py-2">
              <CheckCircle2 className="w-10 h-10 text-[#681C32] mx-auto" />
              <p className="font-semibold text-[#252525]">Reset link sent!</p>
              <p className="text-sm text-[#777777]">
                Check <strong>{email}</strong> for your password reset email.
              </p>
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#681C32] hover:underline"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Sign In</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-[#252525] mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#681C32]"
                  />
                </div>
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#681C32] text-white py-3 text-sm font-semibold hover:bg-[#531527] disabled:opacity-60"
              >
                {loading ? "Sending..." : "Send Reset Link"}
              </button>
              <div className="text-center">
                <Link
                  href="/auth/login"
                  className="inline-flex items-center gap-1.5 text-sm text-[#777777] hover:text-[#681C32]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
