"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Compass, Search, BookOpen, HelpCircle, Users, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { createClient } from "@/lib/supabase/client";
import { LEARNING_CATEGORIES } from "@/lib/constants";
import type { Community, LearningResource, Post, Profile, Question } from "@/types/database";

type Scope = "all" | "people" | "posts" | "resources" | "questions" | "communities";

export default function ExplorePage() {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("All");
  const [scope, setScope] = useState<Scope>("all");
  const [loading, setLoading] = useState(true);

  const [people, setPeople] = useState<Profile[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);

  const runSearch = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const [{ data: pData }, { data: postData }, { data: resData }, { data: qData }, { data: cData }] =
      await Promise.all([
        supabase.from("profiles").select("*").limit(40),
        supabase.from("posts").select("*, author:profiles(*)").order("created_at", { ascending: false }).limit(30),
        supabase.from("learning_resources").select("*, author:profiles(*)").order("created_at", { ascending: false }).limit(30),
        supabase.from("questions").select("*, author:profiles(*)").order("created_at", { ascending: false }).limit(30),
        supabase.from("communities").select("*").order("created_at", { ascending: false }).limit(30),
      ]);

    setPeople((pData as Profile[]) || []);
    setPosts((postData as Post[]) || []);
    setResources((resData as LearningResource[]) || []);
    setQuestions((qData as Question[]) || []);
    setCommunities((cData as Community[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  const q = query.trim().toLowerCase();

  const matchedPeople = people.filter((p) => {
    const textMatch =
      !q ||
      p.full_name.toLowerCase().includes(q) ||
      p.username.toLowerCase().includes(q) ||
      (p.education_or_profession || "").toLowerCase().includes(q) ||
      (p.skills || []).some((s) => s.toLowerCase().includes(q)) ||
      (p.interests || []).some((i) => i.toLowerCase().includes(q));
    const subMatch =
      subject === "All" ||
      (p.skills || []).some((s) => s.toLowerCase().includes(subject.toLowerCase())) ||
      (p.interests || []).some((i) => i.toLowerCase().includes(subject.toLowerCase()));
    return textMatch && subMatch;
  });

  const matchedPosts = posts.filter(
    (p) =>
      (!q ||
        p.content.toLowerCase().includes(q) ||
        (p.hashtags || []).some((h) => h.includes(q))) &&
      (subject === "All" || p.content.toLowerCase().includes(subject.toLowerCase()))
  );

  const matchedResources = resources.filter(
    (r) =>
      (!q ||
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.tags.some((t) => t.toLowerCase().includes(q))) &&
      (subject === "All" || r.category === subject)
  );

  const matchedQuestions = questions.filter(
    (qu) =>
      (!q || qu.title.toLowerCase().includes(q) || qu.description.toLowerCase().includes(q)) &&
      (subject === "All" || qu.subject === subject)
  );

  const matchedCommunities = communities.filter(
    (c) =>
      (!q || c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)) &&
      (subject === "All" || c.category === subject)
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-6 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#681C32]">
              <Compass className="w-4 h-4" />
              <span>Discover Something New</span>
            </div>
            <h1 className="text-2xl font-bold text-[#252525] mt-1">Explore & Search</h1>
            <p className="text-sm text-[#777777]">
              Search across people, skills, subjects, posts, learning resources, questions, and communities.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search skills (Python), people, topics, questions..."
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#681C32]"
              />
            </div>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
            >
              <option value="All">All Subjects</option>
              {LEARNING_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "All"],
                ["people", `People (${matchedPeople.length})`],
                ["posts", `Posts (${matchedPosts.length})`],
                ["resources", `Resources (${matchedResources.length})`],
                ["questions", `Questions (${matchedQuestions.length})`],
                ["communities", `Communities (${matchedCommunities.length})`],
              ] as [Scope, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setScope(id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                  scope === id
                    ? "bg-[#681C32] text-white"
                    : "bg-[#F5F5F5] text-[#252525] hover:bg-[#F3E8EC]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-3xl border border-[#ECE7E8] p-8 h-48 animate-pulse" />
        ) : (
          <div className="space-y-6">
            {(scope === "all" || scope === "people") && matchedPeople.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-[#252525] flex items-center gap-2">
                  <User className="w-4 h-4 text-[#681C32]" />
                  <span>People</span>
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {matchedPeople.slice(0, scope === "all" ? 4 : 30).map((p) => (
                    <Link
                      key={p.id}
                      href={`/profile/${p.username}`}
                      className="bg-white rounded-2xl border border-[#ECE7E8] p-4 flex items-center gap-3 hover:border-[#681C32]/40"
                    >
                      <Avatar src={p.avatar_url} name={p.full_name || p.username} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#252525] truncate">
                          {p.full_name || p.username}
                        </p>
                        <p className="text-xs text-[#777777] truncate">
                          @{p.username} · {(p.skills || []).slice(0, 3).join(", ") || "Learner"}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {(scope === "all" || scope === "resources") && matchedResources.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-[#252525] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#681C32]" />
                  <span>Learning Resources</span>
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {matchedResources.slice(0, scope === "all" ? 4 : 30).map((r) => (
                    <Link
                      key={r.id}
                      href="/learning-hub"
                      className="bg-white rounded-2xl border border-[#ECE7E8] p-4 hover:border-[#681C32]/40"
                    >
                      <span className="text-[11px] font-semibold text-[#681C32]">{r.category}</span>
                      <p className="text-sm font-bold text-[#252525] mt-1">{r.title}</p>
                      <p className="text-xs text-[#777777] line-clamp-2 mt-1">{r.description}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {(scope === "all" || scope === "questions") && matchedQuestions.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-[#252525] flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-[#681C32]" />
                  <span>Questions</span>
                </h2>
                <div className="space-y-2.5">
                  {matchedQuestions.slice(0, scope === "all" ? 4 : 30).map((qu) => (
                    <Link
                      key={qu.id}
                      href="/ask-learn"
                      className="block bg-white rounded-2xl border border-[#ECE7E8] p-4 hover:border-[#681C32]/40"
                    >
                      <span className="text-[11px] font-semibold text-[#681C32]">{qu.subject}</span>
                      <p className="text-sm font-bold text-[#252525] mt-0.5">{qu.title}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {(scope === "all" || scope === "communities") && matchedCommunities.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-[#252525] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#681C32]" />
                  <span>Communities</span>
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {matchedCommunities.slice(0, scope === "all" ? 4 : 30).map((c) => (
                    <Link
                      key={c.id}
                      href={`/communities/${c.slug}`}
                      className="bg-white rounded-2xl border border-[#ECE7E8] p-4 hover:border-[#681C32]/40"
                    >
                      <span className="text-[11px] font-semibold text-[#681C32]">{c.category}</span>
                      <p className="text-sm font-bold text-[#252525] mt-0.5">{c.name}</p>
                      <p className="text-xs text-[#777777] line-clamp-1 mt-1">{c.description}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {(scope === "all" || scope === "posts") && matchedPosts.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-[#252525]">Posts</h2>
                <div className="space-y-2.5">
                  {matchedPosts.slice(0, scope === "all" ? 5 : 30).map((p) => (
                    <Link
                      key={p.id}
                      href="/home"
                      className="block bg-white rounded-2xl border border-[#ECE7E8] p-4 hover:border-[#681C32]/40"
                    >
                      <p className="text-xs font-semibold text-[#681C32]">
                        {p.author?.full_name || p.author?.username}
                      </p>
                      <p className="text-sm text-[#252525] line-clamp-2 mt-1">{p.content}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
