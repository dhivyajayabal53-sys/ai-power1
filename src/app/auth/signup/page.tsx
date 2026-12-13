"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { User, AtSign, Mail, Lock, ShieldCheck, CheckCircle2, ArrowRight } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { NivoLogo } from "@/components/NivoLogo";
import type { AgeGroup } from "@/types/database";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageGroup, setAgeGroup] = useState<AgeGroup>("adult");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [verifySent, setVerifySent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      setError("Supabase environment variables are not configured yet.");
      return;
    }

    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (cleanUsername.length < 3) {
      setError("Username must be at least 3 letters, numbers, or underscores.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
            username: cleanUsername,
            age_group: ageGroup,
          },
        },
      });

      if (signUpError) throw signUpError;

      if (data.session) {
        router.push("/home");
        router.refresh();
      } else {
        setVerifySent(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F8] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="inline-flex justify-center">
            <NivoLogo href="/" size="lg" showTagline />
          </div>
          <h1 className="text-2xl font-bold text-[#252525] mt-5">Join NIVO</h1>
          <p className="text-sm text-[#777777] mt-1">
            Connect with learners, share knowledge, and grow together
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-6 sm:p-8 shadow-sm">
          {verifySent ? (
            <div className="text-center space-y-4 py-4">
              <CheckCircle2 className="w-12 h-12 text-[#681C32] mx-auto" />
              <h2 className="text-lg font-bold text-[#252525]">Check your email to verify</h2>
              <p className="text-sm text-[#777777] leading-relaxed">
                We sent a verification link to <strong className="text-[#252525]">{email}</strong>.
                Confirm your email address to start sharing and learning on NIVO.
              </p>
              <Link
                href="/auth/login"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527]"
              >
                Back to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="fullName" className="block text-sm font-medium text-[#252525] mb-1.5">
                  Full name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#681C32]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="username" className="block text-sm font-medium text-[#252525] mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="aarav_learns"
                    className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#681C32]"
                  />
                </div>
              </div>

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
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#681C32]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-[#252525] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#681C32]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#252525] mb-1.5">
                  Account Safety Profile
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAgeGroup("adult")}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      ageGroup === "adult"
                        ? "border-[#681C32] bg-[#F3E8EC]/70 text-[#681C32]"
                        : "border-[#E5E0E2] bg-[#FAF8F8] text-[#252525]"
                    }`}
                  >
                    <p className="text-xs font-semibold">18+ Learner</p>
                    <p className="text-[11px] text-[#777777] mt-0.5">College, pro, educator</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgeGroup("minor")}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      ageGroup === "minor"
                        ? "border-[#681C32] bg-[#F3E8EC]/70 text-[#681C32]"
                        : "border-[#E5E0E2] bg-[#FAF8F8] text-[#252525]"
                    }`}
                  >
                    <p className="text-xs font-semibold">Under 18 (Student)</p>
                    <p className="text-[11px] text-[#777777] mt-0.5">Enhanced DM safety</p>
                  </button>
                </div>
                <p className="text-[11px] text-[#777777] mt-1.5 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#681C32] shrink-0" />
                  <span>
                    Under-18 accounts automatically restrict messaging & discovery from unknown adults.
                  </span>
                </p>
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#681C32] text-white py-3 text-sm font-semibold hover:bg-[#531527] transition-colors disabled:opacity-60"
              >
                <span>{loading ? "Creating account..." : "Create NIVO Account"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-center text-sm text-[#777777] pt-1">
                Already have an account?{" "}
                <Link href="/auth/login" className="font-semibold text-[#681C32] hover:underline">
                  Sign In
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
