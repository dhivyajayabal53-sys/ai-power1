"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Check,
  MessageCircle,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { createClient } from "@/lib/supabase/client";
import type { Connection, Profile } from "@/types/database";

type Tab = "discover" | "received" | "sent" | "connected" | "following";

export default function ConnectionsPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [people, setPeople] = useState<Profile[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [followerIds, setFollowerIds] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<Tab>("discover");
  const [loading, setLoading] = useState(true);

  const loadNetwork = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }
    setUserId(user.id);

    const [{ data: myProf }, { data: allProfiles }, { data: connRows }, { data: flwRows }, { data: flwrRows }] =
      await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).single(),
        supabase.from("profiles").select("*").neq("id", user.id).limit(100),
        supabase
          .from("connections")
          .select("*, requester:profiles!connections_requester_id_fkey(*), recipient:profiles!connections_recipient_id_fkey(*)")
          .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`),
        supabase.from("follows").select("following_id").eq("follower_id", user.id),
        supabase.from("follows").select("follower_id").eq("following_id", user.id),
      ]);

    const myProfile = (myProf as Profile) || null;
    setMe(myProfile);
    setConnections((connRows as unknown as Connection[]) || []);
    setFollowingIds(new Set((flwRows || []).map((r) => r.following_id)));
    setFollowerIds(new Set((flwrRows || []).map((r) => r.follower_id)));

    const myTags = new Set([
      ...(myProfile?.skills || []).map((s) => s.toLowerCase()),
      ...(myProfile?.interests || []).map((i) => i.toLowerCase()),
    ]);

    const sortedPeople = ((allProfiles || []) as Profile[]).sort((a, b) => {
      const score = (p: Profile) =>
        [...(p.skills || []), ...(p.interests || [])].filter((t) => myTags.has(t.toLowerCase())).length;
      return score(b) - score(a);
    });

    setPeople(sortedPeople);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadNetwork();
  }, [loadNetwork]);

  function getConnWith(otherId: string) {
    return connections.find(
      (c) =>
        (c.requester_id === userId && c.recipient_id === otherId) ||
        (c.recipient_id === userId && c.requester_id === otherId)
    );
  }

  async function sendRequest(recipientId: string) {
    if (!userId) return;
    const supabase = createClient();
    await supabase
      .from("connections")
      .insert({ requester_id: userId, recipient_id: recipientId, status: "pending" });
    loadNetwork();
  }

  async function respondRequest(connId: string, status: "accepted" | "rejected") {
    const supabase = createClient();
    if (status === "rejected") {
      await supabase.from("connections").delete().eq("id", connId);
    } else {
      await supabase.from("connections").update({ status: "accepted" }).eq("id", connId);
    }
    loadNetwork();
  }

  async function cancelOrRemove(connId: string) {
    const supabase = createClient();
    await supabase.from("connections").delete().eq("id", connId);
    loadNetwork();
  }

  async function toggleFollow(targetId: string) {
    if (!userId) return;
    const supabase = createClient();
    if (followingIds.has(targetId)) {
      await supabase
        .from("follows")
        .delete()
        .eq("follower_id", userId)
        .eq("following_id", targetId);
    } else {
      await supabase.from("follows").insert({ follower_id: userId, following_id: targetId });
    }
    loadNetwork();
  }

  async function startChat(otherId: string) {
    if (!userId) return;
    const supabase = createClient();
    const { data: existing } = await supabase
      .from("conversations")
      .select("id")
      .or(
        `and(user_one.eq.${userId},user_two.eq.${otherId}),and(user_one.eq.${otherId},user_two.eq.${userId})`
      )
      .maybeSingle();
    if (existing) {
      router.push(`/messages?c=${existing.id}`);
      return;
    }
    const { data: created } = await supabase
      .from("conversations")
      .insert({ user_one: userId, user_two: otherId })
      .select("id")
      .single();
    if (created) router.push(`/messages?c=${created.id}`);
  }

  const received = connections.filter((c) => c.recipient_id === userId && c.status === "pending");
  const sent = connections.filter((c) => c.requester_id === userId && c.status === "pending");
  const accepted = connections.filter((c) => c.status === "accepted");

  const sharedTags = (p: Profile) => {
    const mySet = new Set([
      ...(me?.skills || []).map((s) => s.toLowerCase()),
      ...(me?.interests || []).map((i) => i.toLowerCase()),
    ]);
    return [...(p.skills || []), ...(p.interests || [])].filter((x) =>
      mySet.has(x.toLowerCase())
    );
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#681C32]">
            <Users className="w-4 h-4" />
            <span>Network & Grow</span>
          </div>
          <h1 className="text-2xl font-bold text-[#252525] mt-1">Connections</h1>
          <p className="text-sm text-[#777777]">
            Discover learners with shared skills and interests, manage requests, and build your study network.
          </p>

          <div className="flex flex-wrap gap-2 mt-4">
            {(
              [
                { id: "discover", label: `Discover (${people.length})` },
                { id: "received", label: `Received (${received.length})` },
                { id: "sent", label: `Sent (${sent.length})` },
                { id: "connected", label: `Connections (${accepted.length})` },
                {
                  id: "following",
                  label: `Following (${followingIds.size}) · Followers (${followerIds.size})`,
                },
              ] as { id: Tab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? "bg-[#681C32] text-white"
                    : "bg-[#F5F5F5] text-[#252525] hover:bg-[#F3E8EC]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-3xl border border-[#ECE7E8] p-5 h-36 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {tab === "discover" && (
              <div className="grid sm:grid-cols-2 gap-4">
                {people.length === 0 ? (
                  <div className="sm:col-span-2 bg-white rounded-3xl border border-[#ECE7E8] p-8 text-center text-sm text-[#777777]">
                    No discoverable learners yet.
                  </div>
                ) : (
                  people.map((p) => {
                    const conn = getConnWith(p.id);
                    const isFlw = followingIds.has(p.id);
                    const matches = sharedTags(p);
                    return (
                      <div
                        key={p.id}
                        className="bg-white rounded-3xl border border-[#ECE7E8] p-5 space-y-3 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <Link
                            href={`/profile/${p.username}`}
                            className="flex items-center gap-3 min-w-0"
                          >
                            <Avatar src={p.avatar_url} name={p.full_name || p.username} size="md" />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#252525] truncate">
                                {p.full_name || p.username}
                              </p>
                              <p className="text-xs text-[#777777] truncate">
                                @{p.username}
                                {p.education_or_profession ? ` · ${p.education_or_profession}` : ""}
                              </p>
                            </div>
                          </Link>
                        </div>

                        {matches.length > 0 && (
                          <div className="flex items-center gap-1.5 text-xs text-[#681C32] bg-[#F3E8EC]/70 px-3 py-1.5 rounded-xl">
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              Shared: {matches.slice(0, 3).join(", ")}
                            </span>
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => toggleFollow(p.id)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                              isFlw
                                ? "bg-[#F3E8EC] text-[#681C32]"
                                : "border border-[#E5E0E2] text-[#252525]"
                            }`}
                          >
                            {isFlw ? (
                              <UserCheck className="w-3.5 h-3.5" />
                            ) : (
                              <UserPlus className="w-3.5 h-3.5" />
                            )}
                            <span>{isFlw ? "Following" : "Follow"}</span>
                          </button>

                          {!conn ? (
                            <button
                              type="button"
                              onClick={() => sendRequest(p.id)}
                              className="px-3.5 py-1.5 rounded-xl bg-[#681C32] text-white text-xs font-semibold hover:bg-[#531527]"
                            >
                              Connect
                            </button>
                          ) : conn.status === "accepted" ? (
                            <button
                              type="button"
                              onClick={() => startChat(p.id)}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#681C32] text-white text-xs font-semibold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Message</span>
                            </button>
                          ) : conn.recipient_id === userId ? (
                            <button
                              type="button"
                              onClick={() => respondRequest(conn.id, "accepted")}
                              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                            >
                              Accept Request
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => cancelOrRemove(conn.id)}
                              className="px-3.5 py-1.5 rounded-xl bg-[#F5F5F5] text-[#777777] text-xs font-semibold"
                            >
                              Pending (Cancel)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === "received" && (
              <div className="space-y-3">
                {received.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#ECE7E8] p-8 text-center text-sm text-[#777777]">
                    No pending connection requests right now.
                  </div>
                ) : (
                  received.map((c) => (
                    <div
                      key={c.id}
                      className="bg-white rounded-2xl border border-[#ECE7E8] p-4 flex items-center justify-between gap-3"
                    >
                      <Link
                        href={`/profile/${c.requester?.username || ""}`}
                        className="flex items-center gap-3"
                      >
                        <Avatar
                          src={c.requester?.avatar_url}
                          name={c.requester?.full_name || c.requester?.username}
                        />
                        <div>
                          <p className="text-sm font-bold text-[#252525]">
                            {c.requester?.full_name || c.requester?.username}
                          </p>
                          <p className="text-xs text-[#777777]">
                            @{c.requester?.username} · {c.requester?.education_or_profession}
                          </p>
                        </div>
                      </Link>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => respondRequest(c.id, "accepted")}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#681C32] text-white text-xs font-semibold"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => respondRequest(c.id, "rejected")}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-[#E5E0E2] text-xs font-semibold"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "sent" && (
              <div className="space-y-3">
                {sent.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#ECE7E8] p-8 text-center text-sm text-[#777777]">
                    You have no outgoing pending requests.
                  </div>
                ) : (
                  sent.map((c) => (
                    <div
                      key={c.id}
                      className="bg-white rounded-2xl border border-[#ECE7E8] p-4 flex items-center justify-between gap-3"
                    >
                      <Link
                        href={`/profile/${c.recipient?.username || ""}`}
                        className="flex items-center gap-3"
                      >
                        <Avatar
                          src={c.recipient?.avatar_url}
                          name={c.recipient?.full_name || c.recipient?.username}
                        />
                        <div>
                          <p className="text-sm font-bold text-[#252525]">
                            {c.recipient?.full_name || c.recipient?.username}
                          </p>
                          <p className="text-xs text-[#777777]">@{c.recipient?.username}</p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={() => cancelOrRemove(c.id)}
                        className="px-3.5 py-2 rounded-xl border border-[#E5E0E2] text-xs font-semibold text-[#777777] hover:text-red-600"
                      >
                        Cancel Request
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "connected" && (
              <div className="space-y-3">
                {accepted.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#ECE7E8] p-8 text-center text-sm text-[#777777]">
                    No connections yet. Discover learners to connect with!
                  </div>
                ) : (
                  accepted.map((c) => {
                    const other = c.requester_id === userId ? c.recipient : c.requester;
                    if (!other) return null;
                    return (
                      <div
                        key={c.id}
                        className="bg-white rounded-2xl border border-[#ECE7E8] p-4 flex items-center justify-between gap-3"
                      >
                        <Link href={`/profile/${other.username}`} className="flex items-center gap-3">
                          <Avatar src={other.avatar_url} name={other.full_name || other.username} />
                          <div>
                            <p className="text-sm font-bold text-[#252525]">
                              {other.full_name || other.username}
                            </p>
                            <p className="text-xs text-[#777777]">
                              @{other.username} · {other.education_or_profession || "Learner"}
                            </p>
                          </div>
                        </Link>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startChat(other.id)}
                            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#681C32] text-white text-xs font-semibold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Message</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelOrRemove(c.id)}
                            className="px-3 py-2 rounded-xl border border-[#E5E0E2] text-xs font-semibold text-[#777777]"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === "following" && (
              <div className="grid sm:grid-cols-2 gap-4">
                {people
                  .filter((p) => followingIds.has(p.id) || followerIds.has(p.id))
                  .map((p) => (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl border border-[#ECE7E8] p-4 flex items-center justify-between gap-3"
                    >
                      <Link href={`/profile/${p.username}`} className="flex items-center gap-3">
                        <Avatar src={p.avatar_url} name={p.full_name || p.username} size="sm" />
                        <div>
                          <p className="text-sm font-semibold text-[#252525]">
                            {p.full_name || p.username}
                          </p>
                          <p className="text-xs text-[#777777]">
                            {followingIds.has(p.id) ? "Following" : ""}{" "}
                            {followerIds.has(p.id) ? "· Follows you" : ""}
                          </p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleFollow(p.id)}
                        className="px-3 py-1.5 rounded-xl bg-[#F3E8EC] text-[#681C32] text-xs font-semibold"
                      >
                        {followingIds.has(p.id) ? "Unfollow" : "Follow Back"}
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
