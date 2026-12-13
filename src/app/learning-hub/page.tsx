"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Bookmark,
  ExternalLink,
  FileText,
  Flag,
  Lightbulb,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { ReportModal } from "@/components/ReportModal";
import { createClient } from "@/lib/supabase/client";
import { uploadUserFile } from "@/lib/upload";
import { LEARNING_CATEGORIES, RESOURCE_TYPES } from "@/lib/constants";
import { parseCsvList, timeAgo } from "@/lib/format";
import type { LearningResource, ResourceCategory, ResourceType } from "@/types/database";

interface EnrichedResource extends LearningResource {
  helpfulCount: number;
  isHelpful: boolean;
  isBookmarked: boolean;
}

export default function LearningHubPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [resources, setResources] = useState<EnrichedResource[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedType, setSelectedType] = useState<string>("All");
  const [savedOnly, setSavedOnly] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ResourceCategory>("Programming");
  const [resourceType, setResourceType] = useState<ResourceType>("notes");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [externalUrl, setExternalUrl] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);

  const loadResources = useCallback(async () => {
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

    let query = supabase
      .from("learning_resources")
      .select("*, author:profiles(*)")
      .order("created_at", { ascending: false })
      .limit(60);

    if (selectedCategory !== "All") {
      query = query.eq("category", selectedCategory);
    }
    if (selectedType !== "All") {
      query = query.eq("resource_type", selectedType);
    }

    const { data: rows } = await query;
    const list = (rows || []) as LearningResource[];
    if (list.length === 0) {
      setResources([]);
      setLoading(false);
      return;
    }

    const ids = list.map((r) => r.id);
    const [{ data: helpfulRows }, { data: bookmarkRows }] = await Promise.all([
      supabase.from("resource_helpful").select("*").in("resource_id", ids),
      supabase
        .from("bookmarks")
        .select("target_id")
        .eq("user_id", user.id)
        .eq("target_type", "resource")
        .in("target_id", ids),
    ]);

    const savedSet = new Set((bookmarkRows || []).map((b) => b.target_id));
    const enriched: EnrichedResource[] = list.map((r) => {
      const rHelpful = (helpfulRows || []).filter((h) => h.resource_id === r.id);
      return {
        ...r,
        helpfulCount: rHelpful.length,
        isHelpful: rHelpful.some((h) => h.user_id === user.id),
        isBookmarked: savedSet.has(r.id),
      };
    });

    setResources(enriched);
    setLoading(false);
  }, [selectedCategory, selectedType]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  async function handleCreateResource(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !title.trim()) return;
    if (!file && !externalUrl.trim()) {
      setFormError("Attach a PDF/notes file or provide a resource link.");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      let fileUrl = "";
      let fileName = "";
      if (file) {
        const uploaded = await uploadUserFile("learning-files", userId, file);
        fileUrl = uploaded.url;
        fileName = uploaded.name;
      }

      const supabase = createClient();
      const { error } = await supabase.from("learning_resources").insert({
        author_id: userId,
        title: title.trim(),
        description: description.trim(),
        category,
        resource_type: resourceType,
        difficulty,
        file_url: fileUrl,
        file_name: fileName,
        external_url: externalUrl.trim(),
        tags: parseCsvList(tagsText.toLowerCase()),
      });
      if (error) throw error;

      setTitle("");
      setDescription("");
      setExternalUrl("");
      setTagsText("");
      setFile(null);
      setShowForm(false);
      loadResources();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not share resource.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleHelpful(res: EnrichedResource) {
    if (!userId) return;
    const supabase = createClient();
    if (res.isHelpful) {
      await supabase
        .from("resource_helpful")
        .delete()
        .eq("resource_id", res.id)
        .eq("user_id", userId);
    } else {
      await supabase.from("resource_helpful").insert({ resource_id: res.id, user_id: userId });
    }
    setResources((prev) =>
      prev.map((item) =>
        item.id === res.id
          ? {
              ...item,
              isHelpful: !item.isHelpful,
              helpfulCount: item.isHelpful ? item.helpfulCount - 1 : item.helpfulCount + 1,
            }
          : item
      )
    );
  }

  async function toggleBookmark(res: EnrichedResource) {
    if (!userId) return;
    const supabase = createClient();
    if (res.isBookmarked) {
      await supabase
        .from("bookmarks")
        .delete()
        .eq("user_id", userId)
        .eq("target_type", "resource")
        .eq("target_id", res.id);
    } else {
      await supabase
        .from("bookmarks")
        .insert({ user_id: userId, target_type: "resource", target_id: res.id });
    }
    setResources((prev) =>
      prev.map((item) =>
        item.id === res.id ? { ...item, isBookmarked: !item.isBookmarked } : item
      )
    );
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    await supabase.from("learning_resources").delete().eq("id", id);
    setResources((prev) => prev.filter((r) => r.id !== id));
  }

  const filtered = resources.filter((r) => {
    if (savedOnly && !r.isBookmarked) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.title.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.tags.some((t) => t.includes(q))
    );
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl border border-[#ECE7E8] p-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#681C32]">
              <BookOpen className="w-4 h-4" />
              <span>Discover Something New</span>
            </div>
            <h1 className="text-2xl font-bold text-[#252525] mt-1">Learning Hub</h1>
            <p className="text-sm text-[#777777]">
              Study materials, notes, PDFs, tutorials, videos, and career guides shared by learners.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] shrink-0"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? "Close Form" : "Share Resource"}</span>
          </button>
        </div>

        {/* Share Resource Form */}
        {showForm && (
          <form
            onSubmit={handleCreateResource}
            className="bg-white rounded-3xl border border-[#ECE7E8] p-6 space-y-4 shadow-sm"
          >
            <h2 className="text-base font-bold text-[#252525]">Share a Learning Resource</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Resource title (e.g., Complete Python Cheat Sheet)"
                className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ResourceCategory)}
                className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
              >
                {LEARNING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={resourceType}
                onChange={(e) => setResourceType(e.target.value as ResourceType)}
                className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
              >
                {RESOURCE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as "beginner" | "intermediate" | "advanced")
                }
                className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
              >
                <option value="beginner">Beginner friendly</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what learners will gain from this resource..."
              className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
            />
            <div className="grid sm:grid-cols-2 gap-4">
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="External URL (video, docs, website)"
                className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Tags (comma-separated: python, basics)"
                className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5F5F5] hover:bg-[#F3E8EC] text-xs font-semibold text-[#252525] cursor-pointer">
                <FileText className="w-4 h-4 text-[#681C32]" />
                <span>{file ? `Selected: ${file.name}` : "Upload PDF / Notes File (Optional)"}</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.md,image/*,video/*"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            {formError && <p className="text-xs text-red-600">{formError}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] disabled:opacity-60"
            >
              {submitting ? "Publishing..." : "Publish to Learning Hub"}
            </button>
          </form>
        )}

        {/* Search & Filters */}
        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search study notes, PDFs, programming tutorials, topics..."
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-[#681C32]"
              />
            </div>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3 py-2 text-sm"
            >
              <option value="All">All formats</option>
              {RESOURCE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSavedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border ${
                savedOnly
                  ? "bg-[#681C32] text-white border-[#681C32]"
                  : "bg-[#FAF8F8] text-[#252525] border-[#E5E0E2]"
              }`}
            >
              <Bookmark className="w-4 h-4" />
              <span>Saved</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["All", ...LEARNING_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? "bg-[#681C32] text-white"
                    : "bg-[#F5F5F5] text-[#252525] hover:bg-[#F3E8EC] hover:text-[#681C32]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Resource Grid */}
        {loading ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-[#ECE7E8] p-5 h-44 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#ECE7E8] p-10 text-center space-y-2">
            <p className="font-semibold text-[#252525]">No learning resources match this filter</p>
            <p className="text-sm text-[#777777]">
              Be the first to share notes or a helpful website in this category!
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {filtered.map((res) => (
              <article
                key={res.id}
                className="bg-white rounded-3xl border border-[#ECE7E8] p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F3E8EC] text-[#681C32] text-[11px] font-semibold">
                        {res.category}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F5F5F5] text-[#777777] text-[11px] font-medium capitalize">
                        {res.resource_type} · {res.difficulty}
                      </span>
                    </div>
                    {res.author_id === userId ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(res.id)}
                        aria-label="Delete resource"
                        className="p-1 text-[#777777] hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReportTargetId(res.id)}
                        aria-label="Report resource"
                        className="p-1 text-[#777777] hover:text-[#681C32]"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-[#252525]">{res.title}</h2>
                    {res.description && (
                      <p className="text-xs text-[#777777] mt-1 line-clamp-3 leading-relaxed">
                        {res.description}
                      </p>
                    )}
                  </div>

                  {res.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {res.tags.map((t) => (
                        <span key={t} className="text-[11px] text-[#681C32] bg-[#FAF8F8] px-2 py-0.5 rounded">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-[#F2EEF0]">
                  <div className="flex items-center justify-between">
                    <Link
                      href={`/profile/${res.author?.username || ""}`}
                      className="flex items-center gap-2 text-xs text-[#777777] hover:text-[#681C32]"
                    >
                      <Avatar
                        src={res.author?.avatar_url}
                        name={res.author?.full_name || res.author?.username}
                        size="xs"
                      />
                      <span className="font-medium text-[#252525]">
                        {res.author?.full_name || res.author?.username}
                      </span>
                      <span>· {timeAgo(res.created_at)}</span>
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleHelpful(res)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                          res.isHelpful
                            ? "bg-[#681C32] text-white"
                            : "bg-[#F5F5F5] text-[#252525] hover:bg-[#F3E8EC]"
                        }`}
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        <span>Helpful! ({res.helpfulCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleBookmark(res)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                          res.isBookmarked
                            ? "bg-[#F3E8EC] text-[#681C32]"
                            : "bg-[#F5F5F5] text-[#252525]"
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${res.isBookmarked ? "fill-current" : ""}`} />
                        <span>{res.isBookmarked ? "Saved" : "Save"}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {res.file_url && (
                        <a
                          href={res.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#681C32] text-white text-xs font-semibold hover:bg-[#531527]"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Open File</span>
                        </a>
                      )}
                      {res.external_url && (
                        <a
                          href={res.external_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#681C32] text-[#681C32] text-xs font-semibold hover:bg-[#F3E8EC]"
                        >
                          <span>Visit</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {reportTargetId && (
        <ReportModal
          targetType="resource"
          targetId={reportTargetId}
          targetLabel="learning resource"
          onClose={() => setReportTargetId(null)}
        />
      )}
    </AppShell>
  );
}
