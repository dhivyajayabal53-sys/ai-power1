"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Plus, Search, Users, Lock, Globe, X, ArrowRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";
import { LEARNING_CATEGORIES } from "@/lib/constants";
import { slugify } from "@/lib/format";
import type { Community } from "@/types/database";

interface EnrichedCommunity extends Community {
  memberCount: number;
  isMember: boolean;
}

export default function CommunitiesPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [communities, setCommunities] = useState<EnrichedCommunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(LEARNING_CATEGORIES[0]);
  const [isPrivate, setIsPrivate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const loadCommunities = useCallback(async () => {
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

    const [{ data: comms }, { data: members }] = await Promise.all([
      supabase.from("communities").select("*").order("created_at", { ascending: false }),
      supabase.from("community_members").select("community_id, user_id"),
    ]);

    const enriched: EnrichedCommunity[] = ((comms || []) as Community[]).map((c) => {
      const m = (members || []).filter((row) => row.community_id === c.id);
      return {
        ...c,
        memberCount: m.length,
        isMember: m.some((row) => row.user_id === user.id),
      };
    });

    setCommunities(enriched);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadCommunities();
  }, [loadCommunities]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !name.trim()) return;
    setCreating(true);
    setError("");
    try {
      const baseSlug = slugify(name) || "community";
      const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
      const supabase = createClient();
      const { error: insertErr } = await supabase.from("communities").insert({
        name: name.trim(),
        slug,
        description: description.trim(),
        category,
        creator_id: userId,
        is_private: isPrivate,
      });
      if (insertErr) throw insertErr;
      setName("");
      setDescription("");
      setIsPrivate(false);
      setShowCreate(false);
      loadCommunities();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create community.");
    } finally {
      setCreating(false);
    }
  }

  async function toggleMembership(c: EnrichedCommunity) {
    if (!userId) return;
    const supabase = createClient();
    if (c.isMember) {
      await supabase
        .from("community_members")
        .delete()
        .eq("community_id", c.id)
        .eq("user_id", userId);
    } else {
      await supabase
        .from("community_members")
        .insert({ community_id: c.id, user_id: userId, role: "member" });
    }
    loadCommunities();
  }

  const filtered = communities.filter((c) => {
    if (categoryFilter !== "All" && c.category !== categoryFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl border border-[#ECE7E8] p-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#681C32]">
              <Users className="w-4 h-4" />
              <span>Learn Together</span>
            </div>
            <h1 className="text-2xl font-bold text-[#252525] mt-1">Communities</h1>
            <p className="text-sm text-[#777777]">
              Join focused study groups—like Python Learners, AI Community, Mathematics, and Career Prep.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] shrink-0"
          >
            {showCreate ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showCreate ? "Close" : "Create Community"}</span>
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-3xl border border-[#ECE7E8] p-6 space-y-4 shadow-sm"
          >
            <h2 className="text-base font-bold text-[#252525]">Start a New Learning Community</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Community name (e.g., Python Learners)"
                className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
              >
                {LEARNING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What will members learn, discuss, and share here?"
              className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
            />
            <label className="inline-flex items-center gap-2 text-sm text-[#252525] cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="accent-[#681C32]"
              />
              <span>Private community (posts visible to members only)</span>
            </label>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <div>
              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] disabled:opacity-60"
              >
                {creating ? "Creating..." : "Create Community"}
              </button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search communities by topic or name..."
              className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] pl-10 pr-4 py-2 text-sm"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3 py-2 text-sm"
          >
            <option value="All">All Categories</option>
            {LEARNING_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-3xl border border-[#ECE7E8] p-6 h-40 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#ECE7E8] p-10 text-center space-y-2">
            <p className="font-semibold text-[#252525]">No communities found yet</p>
            <p className="text-sm text-[#777777]">
              Create the first learning community for your favorite subject!
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {filtered.map((c) => (
              <article
                key={c.id}
                className="bg-white rounded-3xl border border-[#ECE7E8] p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F3E8EC] text-[#681C32] text-[11px] font-semibold">
                      {c.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[#777777]">
                      {c.is_private ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                      <span>{c.memberCount} members</span>
                    </span>
                  </div>
                  <Link href={`/communities/${c.slug}`} className="block group">
                    <h2 className="text-lg font-bold text-[#252525] group-hover:text-[#681C32]">
                      {c.name}
                    </h2>
                  </Link>
                  <p className="text-xs text-[#777777] line-clamp-2 leading-relaxed">
                    {c.description || "A collaborative learning community on NIVO."}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#F2EEF0]">
                  <button
                    type="button"
                    onClick={() => toggleMembership(c)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                      c.isMember
                        ? "bg-[#F3E8EC] text-[#681C32] hover:bg-[#E7D3DA]"
                        : "bg-[#681C32] text-white hover:bg-[#531527]"
                    }`}
                  >
                    {c.isMember ? "Joined (Leave)" : "Join Community"}
                  </button>
                  <Link
                    href={`/communities/${c.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#681C32] hover:underline"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
