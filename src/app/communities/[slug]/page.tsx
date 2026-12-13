"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Flag, Shield, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { PostComposer } from "@/components/PostComposer";
import { PostCard, type EnrichedPost } from "@/components/PostCard";
import { ReportModal } from "@/components/ReportModal";
import { createClient } from "@/lib/supabase/client";
import type { Community, Post, PostComment, PostReaction, Profile } from "@/types/database";

interface MemberRow {
  community_id: string;
  user_id: string;
  role: "admin" | "moderator" | "member";
  profile?: Profile;
}

export default function CommunityDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";

  const [userId, setUserId] = useState<string | null>(null);
  const [community, setCommunity] = useState<Community | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [tab, setTab] = useState<"feed" | "members">("feed");
  const [loading, setLoading] = useState(true);
  const [reporting, setReporting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !slug) {
      setLoading(false);
      return;
    }
    setUserId(user.id);

    const { data: comm } = await supabase
      .from("communities")
      .select("*")
      .eq("slug", decodeURIComponent(slug))
      .maybeSingle();

    if (!comm) {
      setCommunity(null);
      setLoading(false);
      return;
    }
    setCommunity(comm as Community);

    const [{ data: memberRows }, { data: rawPosts }] = await Promise.all([
      supabase
        .from("community_members")
        .select("*, profile:profiles(*)")
        .eq("community_id", comm.id),
      supabase
        .from("posts")
        .select("*, author:profiles(*)")
        .eq("community_id", comm.id)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    setMembers((memberRows as unknown as MemberRow[]) || []);

    const pList = (rawPosts || []) as Post[];
    if (pList.length > 0) {
      const pIds = pList.map((p) => p.id);
      const [{ data: reactions }, { data: comments }, { data: bookmarks }] = await Promise.all([
        supabase.from("post_reactions").select("*").in("post_id", pIds),
        supabase
          .from("post_comments")
          .select("*, author:profiles(*)")
          .in("post_id", pIds)
          .order("created_at", { ascending: true }),
        supabase
          .from("bookmarks")
          .select("target_id")
          .eq("user_id", user.id)
          .eq("target_type", "post")
          .in("target_id", pIds),
      ]);
      const savedSet = new Set((bookmarks || []).map((b) => b.target_id));
      setPosts(
        pList.map((p) => ({
          ...p,
          reactions: ((reactions || []) as PostReaction[]).filter((r) => r.post_id === p.id),
          comments: ((comments || []) as PostComment[]).filter((c) => c.post_id === p.id),
          isBookmarked: savedSet.has(p.id),
        }))
      );
    } else {
      setPosts([]);
    }

    setLoading(false);
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const myMember = members.find((m) => m.user_id === userId);
  const isAdmin = myMember?.role === "admin" || myMember?.role === "moderator";

  async function toggleJoin() {
    if (!userId || !community) return;
    const supabase = createClient();
    if (myMember) {
      await supabase
        .from("community_members")
        .delete()
        .eq("community_id", community.id)
        .eq("user_id", userId);
    } else {
      await supabase
        .from("community_members")
        .insert({ community_id: community.id, user_id: userId, role: "member" });
    }
    loadData();
  }

  async function updateMemberRole(targetUserId: string, role: "moderator" | "member") {
    if (!community || !isAdmin) return;
    const supabase = createClient();
    await supabase
      .from("community_members")
      .update({ role })
      .eq("community_id", community.id)
      .eq("user_id", targetUserId);
    loadData();
  }

  async function removeMember(targetUserId: string) {
    if (!community || !isAdmin) return;
    const supabase = createClient();
    await supabase
      .from("community_members")
      .delete()
      .eq("community_id", community.id)
      .eq("user_id", targetUserId);
    loadData();
  }

  if (loading) {
    return (
      <AppShell>
        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-8 h-48 animate-pulse" />
      </AppShell>
    );
  }

  if (!community) {
    return (
      <AppShell>
        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-10 text-center space-y-3">
          <h1 className="text-xl font-bold text-[#252525]">Community not found</h1>
          <Link
            href="/communities"
            className="inline-flex px-4 py-2 rounded-xl bg-[#681C32] text-white text-sm font-semibold"
          >
            Back to Communities
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href="/communities"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#681C32] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Communities</span>
        </Link>

        <section className="bg-white rounded-3xl border border-[#ECE7E8] p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F3E8EC] text-[#681C32] text-xs font-semibold">
                {community.category}
              </span>
              <h1 className="text-2xl font-bold text-[#252525] mt-2">{community.name}</h1>
              <p className="text-sm text-[#777777] mt-1">{community.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleJoin}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold ${
                  myMember
                    ? "bg-[#F3E8EC] text-[#681C32]"
                    : "bg-[#681C32] text-white hover:bg-[#531527]"
                }`}
              >
                {myMember ? "Joined" : "Join Community"}
              </button>
              <button
                type="button"
                onClick={() => setReporting(true)}
                aria-label="Report community"
                className="p-2.5 rounded-xl border border-[#E5E0E2] text-[#777777] hover:text-[#681C32]"
              >
                <Flag className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-[#F2EEF0]">
            <button
              type="button"
              onClick={() => setTab("feed")}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold ${
                tab === "feed" ? "bg-[#681C32] text-white" : "text-[#777777] hover:bg-[#F5F5F5]"
              }`}
            >
              Discussions ({posts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("members")}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold ${
                tab === "members" ? "bg-[#681C32] text-white" : "text-[#777777] hover:bg-[#F5F5F5]"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Members ({members.length})</span>
            </button>
          </div>
        </section>

        {tab === "feed" ? (
          <div className="space-y-4">
            {myMember && userId ? (
              <PostComposer
                userId={userId}
                communityId={community.id}
                placeholder={`Share a discussion, note, or question in ${community.name}...`}
                onPostCreated={loadData}
              />
            ) : (
              <div className="bg-[#F3E8EC]/60 border border-[#E5CCD5] rounded-2xl p-4 text-sm text-[#681C32]">
                Join <strong>{community.name}</strong> to post and participate in community discussions.
              </div>
            )}

            {posts.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#ECE7E8] p-8 text-center text-sm text-[#777777]">
                No discussions yet. Start the first topic!
              </div>
            ) : (
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={userId || ""}
                  onUpdated={loadData}
                />
              ))
            )}
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-[#ECE7E8] p-5 space-y-3">
            {members.map((m) => (
              <div
                key={m.user_id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF8F8] border border-[#ECE7E8]"
              >
                <Link
                  href={`/profile/${m.profile?.username || ""}`}
                  className="flex items-center gap-3"
                >
                  <Avatar
                    src={m.profile?.avatar_url}
                    name={m.profile?.full_name || m.profile?.username}
                    size="sm"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#252525]">
                      {m.profile?.full_name || m.profile?.username}
                    </p>
                    <p className="text-xs text-[#777777]">
                      @{m.profile?.username} · {m.role}
                    </p>
                  </div>
                </Link>

                {isAdmin && m.user_id !== userId && m.role !== "admin" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateMemberRole(m.user_id, m.role === "moderator" ? "member" : "moderator")
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#E5E0E2] text-xs font-semibold text-[#252525]"
                    >
                      <Shield className="w-3.5 h-3.5 text-[#681C32]" />
                      <span>{m.role === "moderator" ? "Set Member" : "Make Mod"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeMember(m.user_id)}
                      className="px-3 py-1.5 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {reporting && (
        <ReportModal
          targetType="community"
          targetId={community.id}
          targetLabel={community.name}
          onClose={() => setReporting(false)}
        />
      )}
    </AppShell>
  );
}
