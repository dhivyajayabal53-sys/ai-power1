"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { createClient } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/format";
import type { Notification } from "@/types/database";

function getHref(n: Notification): string {
  if (n.entity_type === "conversation" && n.entity_id) return `/messages?c=${n.entity_id}`;
  if (n.entity_type === "connection") return "/connections";
  if (n.entity_type === "question") return "/ask-learn";
  if (n.entity_type === "profile" && n.actor?.username) return `/profile/${n.actor.username}`;
  return "/home";
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from("notifications")
      .select("*, actor:profiles!notifications_actor_id_fkey(*)")
      .eq("recipient_id", user.id)
      .order("created_at", { ascending: false })
      .limit(60);

    setNotifications((data as unknown as Notification[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  async function markAllRead() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("recipient_id", user.id)
      .eq("is_read", false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  async function markOneRead(id: string) {
    const supabase = createClient();
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-3xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-3xl border border-[#ECE7E8] p-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#681C32]">
              <Bell className="w-4 h-4" />
              <span>Stay Updated</span>
            </div>
            <h1 className="text-2xl font-bold text-[#252525] mt-1">Notifications</h1>
          </div>
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F3E8EC] text-[#681C32] text-xs font-semibold hover:bg-[#E7D3DA]"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all as read</span>
          </button>
        </div>

        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-[#ECE7E8] p-4 h-16 animate-pulse" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#ECE7E8] p-10 text-center text-sm text-[#777777]">
            No notifications yet. Interact with learners to see updates here!
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-[#ECE7E8] divide-y divide-[#F2EEF0] overflow-hidden">
            {notifications.map((n) => (
              <Link
                key={n.id}
                href={getHref(n)}
                onClick={() => !n.is_read && markOneRead(n.id)}
                className={`flex items-center justify-between gap-3 p-4 hover:bg-[#FAF8F8] transition-colors ${
                  !n.is_read ? "bg-[#F3E8EC]/40" : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={n.actor?.avatar_url}
                    name={n.actor?.full_name || n.actor?.username || "N"}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm text-[#252525]">{n.message}</p>
                    <p className="text-xs text-[#777777]">{timeAgo(n.created_at)}</p>
                  </div>
                </div>
                {!n.is_read && <span className="h-2.5 w-2.5 rounded-full bg-[#681C32] shrink-0" />}
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
