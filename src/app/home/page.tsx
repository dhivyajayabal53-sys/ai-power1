"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Sparkles, BookOpen, HelpCircle, Users, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PostComposer } from "@/components/PostComposer";
import { PostCard, type EnrichedPost } from "@/components/PostCard";
import { createClient } from "@/lib/supabase/client";
import type { Post, PostComment, PostReaction } from "@/types/database";

const PAGE_SIZE = 10;

export default function HomePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<"all" | "following">("all");
  const [hashtagFilter, setHashtagFilter] = useState<string>("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [hasMore, setHasMore] = useState(false);

  const loadFeed = useCallback(async () => {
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

    let followingIds: string[] = [];
    if (filterMode === "following") {
      const { data: fRows } = await supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", user.id);
      followingIds = [user.id, ...(fRows || []).map((f) => f.following_id)];
    }

    let query = supabase
      .from("posts")
      .select("*, author:profiles(*), community:communities(id, name, slug)")
      .order("created_at", { ascending: false })
      .limit(limit + 1);

    if (filterMode === "following" && followingIds.length > 0) {
      query = query.in("author_id", followingIds);
    }
    if (hashtagFilter) {
      query = query.contains("hashtags", [hashtagFilter]);
    }

    const { data: rawPosts } = await query;
    const rows = (rawPosts || []) as Post[];
    setHasMore(rows.length > limit);
    const sliced = rows.slice(0, limit);

    if (sliced.length === 0) {
      setPosts([]);
      setLoading(false);
      return;
    }

    const postIds = sliced.map((p) => p.id);
    const [{ data: reactions }, { data: comments }, { data: bookmarks }] = await Promise.all([
      supabase.from("post_reactions").select("*").in("post_id", postIds),
      supabase
        .from("post_comments")
        .select("*, author:profiles(*)")
        .in("post_id", postIds)
        .order("created_at", { ascending: true }),
      supabase
        .from("bookmarks")
        .select("target_id")
        .eq("user_id", user.id)
        .eq("target_type", "post")
        .in("target_id", postIds),
    ]);

    const bookmarkedSet = new Set((bookmarks || []).map((b) => b.target_id));
    const enriched: EnrichedPost[] = sliced.map((p) => ({
      ...p,
      reactions: ((reactions || []) as PostReaction[]).filter((r) => r.post_id === p.id),
      comments: ((comments || []) as PostComment[]).filter((c) => c.post_id === p.id),
      isBookmarked: bookmarkedSet.has(p.id),
    }));

    setPosts(enriched);
    setLoading(false);
  }, [filterMode, hashtagFilter, limit]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  return (
    <AppShell>
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          {/* Positive Banner */}
          <div className="rounded-3xl bg-white border border-[#ECE7E8] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#681C32]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Connect. Learn. Share.</span>
              </div>
              <h1 className="text-xl font-bold text-[#252525] mt-1">Your Learning Feed</h1>
              <p className="text-xs text-[#777777]">
                Discover something new and share a win, note, or helpful resource.
              </p>
            </div>
            <div className="flex items-center gap-1.5 bg-[#FAF8F8] p-1 rounded-xl border border-[#ECE7E8]">
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  filterMode === "all" ? "bg-[#681C32] text-white" : "text-[#777777]"
                }`}
              >
                For You
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("following")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  filterMode === "following" ? "bg-[#681C32] text-white" : "text-[#777777]"
                }`}
              >
                Following
              </button>
            </div>
          </div>

          {userId && <PostComposer userId={userId} onPostCreated={loadFeed} />}

          {hashtagFilter && (
            <div className="flex items-center justify-between rounded-2xl bg-[#F3E8EC] px-4 py-2.5 text-xs font-semibold text-[#681C32]">
              <span>Filtering by #{hashtagFilter}</span>
              <button type="button" onClick={() => setHashtagFilter("")} aria-label="Clear hashtag">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-white rounded-3xl border border-[#ECE7E8] p-6 animate-pulse space-y-3">
                  <div className="h-4 w-40 bg-[#F5F5F5] rounded" />
                  <div className="h-16 bg-[#F5F5F5] rounded-xl" />
                </div>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#ECE7E8] p-10 text-center space-y-3">
              <p className="text-base font-semibold text-[#252525]">No posts in this feed yet</p>
              <p className="text-sm text-[#777777]">
                Share your first study insight above or follow learners in Explore!
              </p>
              <Link
                href="/explore"
                className="inline-flex px-4 py-2 rounded-xl bg-[#681C32] text-white text-xs font-semibold"
              >
                Explore Learners & Communities
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={userId || ""}
                  onUpdated={loadFeed}
                  onHashtagClick={(tag) => setHashtagFilter(tag)}
                />
              ))}
              {hasMore && (
                <button
                  type="button"
                  onClick={() => setLimit((l) => l + PAGE_SIZE)}
                  className="w-full py-3 rounded-2xl bg-white border border-[#ECE7E8] text-sm font-semibold text-[#681C32] hover:bg-[#F3E8EC]"
                >
                  Load more posts
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Quick Learning Shortcuts */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-3xl border border-[#ECE7E8] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#252525]">Quick Learning Actions</h2>
            <div className="space-y-2">
              <Link
                href="/learning-hub"
                className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF8F8] hover:bg-[#F3E8EC] transition-colors"
              >
                <BookOpen className="w-5 h-5 text-[#681C32]" />
                <div>
                  <p className="text-xs font-semibold text-[#252525]">Learning Hub</p>
                  <p className="text-[11px] text-[#777777]">Notes, PDFs & tutorials</p>
                </div>
              </Link>
              <Link
                href="/ask-learn"
                className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF8F8] hover:bg-[#F3E8EC] transition-colors"
              >
                <HelpCircle className="w-5 h-5 text-[#681C32]" />
                <div>
                  <p className="text-xs font-semibold text-[#252525]">Ask & Learn</p>
                  <p className="text-[11px] text-[#777777]">Solve doubts together</p>
                </div>
              </Link>
              <Link
                href="/communities"
                className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF8F8] hover:bg-[#F3E8EC] transition-colors"
              >
                <Users className="w-5 h-5 text-[#681C32]" />
                <div>
                  <p className="text-xs font-semibold text-[#252525]">Communities</p>
                  <p className="text-[11px] text-[#777777]">Join topic-based groups</p>
                </div>
              </Link>
            </div>
          </div>

          <div className="rounded-3xl bg-[#681C32] text-white p-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F3E8EC]">
              Daily Habit
            </p>
            <p className="text-sm font-semibold">Great Progress Starts Small</p>
            <p className="text-xs text-[#F3E8EC] leading-relaxed">
              Bookmark one guide, answer one question, or encourage one peer today.
            </p>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
