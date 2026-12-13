"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Shield, Lock, Eye, MessageSquare, UserX, LogOut, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";
import type { MessagePermission, Profile, ProfileVisibility } from "@/types/database";

interface BlockedRow {
  blocked_id: string;
  blocked_profile?: Profile;
}

export default function SettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [visibility, setVisibility] = useState<ProfileVisibility>("public");
  const [allowMessagesFrom, setAllowMessagesFrom] = useState<MessagePermission>("connections");
  const [allowDiscovery, setAllowDiscovery] = useState(true);
  const [blockedList, setBlockedList] = useState<BlockedRow[]>([]);
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [{ data: prof }, { data: blocks }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).single(),
        supabase
          .from("blocks")
          .select("blocked_id, blocked_profile:profiles!blocks_blocked_id_fkey(*)")
          .eq("blocker_id", user.id),
      ]);

      if (prof) {
        const p = prof as Profile;
        setProfile(p);
        setVisibility(p.profile_visibility);
        setAllowMessagesFrom(p.allow_messages_from);
        setAllowDiscovery(p.allow_discovery);
      }
      setBlockedList((blocks as unknown as BlockedRow[]) || []);
    }
    load();
  }, []);

  async function savePrivacy(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const supabase = createClient();
      const { error: err } = await supabase
        .from("profiles")
        .update({
          profile_visibility: visibility,
          allow_messages_from: allowMessagesFrom,
          allow_discovery: allowDiscovery,
        })
        .eq("id", profile.id);
      if (err) throw err;
      setMessage("Privacy and safety settings saved!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUnblock(blockedId: string) {
    if (!profile) return;
    const supabase = createClient();
    await supabase
      .from("blocks")
      .delete()
      .eq("blocker_id", profile.id)
      .eq("blocked_id", blockedId);
    setBlockedList((list) => list.filter((b) => b.blocked_id !== blockedId));
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    setError("");
    setMessage("");
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({ password: newPassword });
    if (err) {
      setError(err.message);
    } else {
      setNewPassword("");
      setMessage("Password updated securely.");
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-bold text-[#252525]">Settings & Safety</h1>
          <p className="text-sm text-[#777777] mt-1">
            Control your profile visibility, messaging boundaries, and account security.
          </p>
        </div>

        {message && (
          <div className="rounded-2xl bg-[#F3E8EC] border border-[#E5CCD5] px-4 py-3 text-sm text-[#681C32] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={savePrivacy}
          className="bg-white rounded-3xl border border-[#ECE7E8] p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center gap-2 text-[#681C32] font-semibold">
            <Shield className="w-5 h-5" />
            <h2>Privacy & Minor Safety Controls</h2>
          </div>

          {profile?.age_group === "minor" && (
            <div className="rounded-2xl bg-[#F3E8EC]/70 border border-[#E5CCD5] p-3.5 text-xs text-[#681C32]">
              <strong>Student Safety Protection Active:</strong> Unknown adults cannot direct-message
              your account unless you have an accepted connection.
            </div>
          )}

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-[#252525] mb-1.5">
              <Eye className="w-4 h-4 text-[#777777]" />
              <span>Profile Visibility</span>
            </label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}
              className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
            >
              <option value="public">Public — Visible to learners on NIVO</option>
              <option value="connections">Connections only</option>
              <option value="private">Private — Only visible to you</option>
            </select>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-[#252525] mb-1.5">
              <MessageSquare className="w-4 h-4 text-[#777777]" />
              <span>Who can send you direct messages?</span>
            </label>
            <select
              value={allowMessagesFrom}
              onChange={(e) => setAllowMessagesFrom(e.target.value as MessagePermission)}
              className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
            >
              <option value="connections">Accepted connections only (Recommended)</option>
              <option value="everyone">Everyone in the same age group</option>
              <option value="nobody">Nobody (Disable direct messages)</option>
            </select>
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FAF8F8] border border-[#ECE7E8] cursor-pointer">
            <input
              type="checkbox"
              checked={allowDiscovery}
              onChange={(e) => setAllowDiscovery(e.target.checked)}
              className="mt-1 accent-[#681C32]"
            />
            <div>
              <p className="text-sm font-medium text-[#252525]">
                Appear in interest & skill recommendations
              </p>
              <p className="text-xs text-[#777777]">
                Allow learners with shared skills and goals to discover your profile.
              </p>
            </div>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Privacy Settings"}
          </button>
        </form>

        {/* Blocked Users */}
        <section className="bg-white rounded-3xl border border-[#ECE7E8] p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 text-[#252525] font-semibold">
            <UserX className="w-5 h-5 text-[#681C32]" />
            <h2>Blocked Accounts ({blockedList.length})</h2>
          </div>
          {blockedList.length === 0 ? (
            <p className="text-sm text-[#777777]">You haven&apos;t blocked any accounts.</p>
          ) : (
            <div className="space-y-2">
              {blockedList.map((b) => (
                <div
                  key={b.blocked_id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF8F8] border border-[#ECE7E8]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#252525]">
                      {b.blocked_profile?.full_name || "Blocked User"}
                    </p>
                    <p className="text-xs text-[#777777]">
                      @{b.blocked_profile?.username || b.blocked_id.slice(0, 8)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnblock(b.blocked_id)}
                    className="px-3.5 py-1.5 rounded-xl border border-[#E5E0E2] bg-white text-xs font-semibold hover:bg-[#F5F5F5]"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Password Change & Sign Out */}
        <section className="bg-white rounded-3xl border border-[#ECE7E8] p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 text-[#252525] font-semibold">
            <Lock className="w-5 h-5 text-[#681C32]" />
            <h2>Account Security</h2>
          </div>
          <form onSubmit={handleChangePassword} className="flex flex-col sm:flex-row gap-3">
            <input
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 characters)"
              className="flex-1 rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527]"
            >
              Update Password
            </button>
          </form>

          <div className="pt-3 border-t border-[#ECE7E8] flex items-center justify-between">
            <span className="text-sm text-[#777777]">Signed in on this device</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E5E0E2] text-sm font-semibold text-[#681C32] hover:bg-[#F3E8EC]"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
