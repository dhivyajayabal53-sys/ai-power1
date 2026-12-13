"use client";

import { useCallback, useEffect, useState } from "react";
import { Shield, Trash2, CheckCircle2, Ban, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/format";
import type { Profile, Report } from "@/types/database";

export default function AdminPage() {
  const [me, setMe] = useState<Profile | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [tab, setTab] = useState<"reports" | "users">("reports");
  const [loading, setLoading] = useState(true);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { data: myProf } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    const p = (myProf as Profile) || null;
    setMe(p);

    if (p && (p.role === "admin" || p.role === "moderator")) {
      const [{ data: rRows }, { data: uRows }] = await Promise.all([
        supabase.from("reports").select("*").order("created_at", { ascending: false }).limit(100),
        supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(100),
      ]);
      setReports((rRows as Report[]) || []);
      setUsers((uRows as Profile[]) || []);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  async function updateReport(reportId: string, status: Report["status"]) {
    if (!me) return;
    const supabase = createClient();
    await supabase
      .from("reports")
      .update({ status, reviewed_by: me.id })
      .eq("id", reportId);
    loadAdmin();
  }

  async function removeReportedTarget(r: Report) {
    const supabase = createClient();
    if (r.target_type === "post") await supabase.from("posts").delete().eq("id", r.target_id);
    if (r.target_type === "comment") await supabase.from("post_comments").delete().eq("id", r.target_id);
    if (r.target_type === "question") await supabase.from("questions").delete().eq("id", r.target_id);
    if (r.target_type === "answer") await supabase.from("answers").delete().eq("id", r.target_id);
    if (r.target_type === "resource") await supabase.from("learning_resources").delete().eq("id", r.target_id);
    if (r.target_type === "community") await supabase.from("communities").delete().eq("id", r.target_id);
    if (r.target_type === "user") {
      await supabase.from("profiles").update({ is_suspended: true }).eq("id", r.target_id);
    }
    await updateReport(r.id, "resolved");
  }

  async function toggleSuspend(target: Profile) {
    const supabase = createClient();
    await supabase
      .from("profiles")
      .update({ is_suspended: !target.is_suspended })
      .eq("id", target.id);
    loadAdmin();
  }

  async function changeRole(target: Profile, role: Profile["role"]) {
    const supabase = createClient();
    await supabase.from("profiles").update({ role }).eq("id", target.id);
    loadAdmin();
  }

  if (loading) {
    return (
      <AppShell>
        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-8 h-48 animate-pulse" />
      </AppShell>
    );
  }

  if (!me || (me.role !== "admin" && me.role !== "moderator")) {
    return (
      <AppShell>
        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-10 text-center space-y-2">
          <Shield className="w-10 h-10 text-[#681C32] mx-auto" />
          <h1 className="text-xl font-bold text-[#252525]">Moderator Access Required</h1>
          <p className="text-sm text-[#777777]">
            This moderation console is restricted to NIVO administrators and moderators.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#681C32]">
            <Shield className="w-4 h-4" />
            <span>Community Safety</span>
          </div>
          <h1 className="text-2xl font-bold text-[#252525] mt-1">Admin & Moderation</h1>
          <div className="flex gap-2 mt-4">
            <button
              type="button"
              onClick={() => setTab("reports")}
              className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                tab === "reports" ? "bg-[#681C32] text-white" : "bg-[#F5F5F5] text-[#252525]"
              }`}
            >
              Reports ({reports.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("users")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold ${
                tab === "users" ? "bg-[#681C32] text-white" : "bg-[#F5F5F5] text-[#252525]"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Users ({users.length})</span>
            </button>
          </div>
        </div>

        {tab === "reports" ? (
          <div className="space-y-3">
            {reports.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#ECE7E8] p-8 text-center text-sm text-[#777777]">
                No reports submitted yet.
              </div>
            ) : (
              reports.map((r) => (
                <div
                  key={r.id}
                  className="bg-white rounded-2xl border border-[#ECE7E8] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F3E8EC] text-[#681C32] text-xs font-semibold uppercase">
                        {r.target_type}
                      </span>
                      <span className="text-xs font-semibold text-[#252525]">{r.reason}</span>
                    </div>
                    <span className="text-xs text-[#777777]">
                      Status: <strong>{r.status}</strong> · {timeAgo(r.created_at)}
                    </span>
                  </div>
                  {r.details && <p className="text-xs text-[#555555]">{r.details}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => removeReportedTarget(r)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {r.target_type === "user" ? "Suspend Account" : "Remove Content"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateReport(r.id, "dismissed")}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E5E0E2] text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-[#ECE7E8] divide-y divide-[#F2EEF0]">
            {users.map((u) => (
              <div key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#252525]">
                    {u.full_name || u.username}{" "}
                    <span className="text-xs font-normal text-[#777777]">@{u.username}</span>
                  </p>
                  <p className="text-xs text-[#777777]">
                    Role: {u.role} · Age group: {u.age_group} ·{" "}
                    {u.is_suspended ? "Suspended" : "Active"}
                  </p>
                </div>
                {u.id !== me.id && (
                  <div className="flex items-center gap-2">
                    {me.role === "admin" && (
                      <select
                        value={u.role}
                        onChange={(e) => changeRole(u, e.target.value as Profile["role"])}
                        className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-2.5 py-1.5 text-xs"
                      >
                        <option value="member">member</option>
                        <option value="moderator">moderator</option>
                        <option value="admin">admin</option>
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleSuspend(u)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                        u.is_suspended
                          ? "bg-emerald-600 text-white"
                          : "border border-red-200 text-red-600"
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{u.is_suspended ? "Unsuspend" : "Suspend"}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
