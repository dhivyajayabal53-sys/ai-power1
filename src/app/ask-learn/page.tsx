"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  FileText,
  Flag,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Plus,
  Reply,
  Search,
  Send,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { ReportModal } from "@/components/ReportModal";
import { createClient } from "@/lib/supabase/client";
import { uploadUserFile } from "@/lib/upload";
import { LEARNING_CATEGORIES } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import type { Answer, Question } from "@/types/database";

interface EnrichedAnswer extends Answer {
  helpfulCount: number;
  isHelpful: boolean;
}

interface EnrichedQuestion extends Question {
  answers: EnrichedAnswer[];
}

export default function AskLearnPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<EnrichedQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  const [subjectFilter, setSubjectFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "resolved">("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Ask question form
  const [showAsk, setShowAsk] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState<string>(LEARNING_CATEGORIES[0]);
  const [file, setFile] = useState<File | null>(null);
  const [submittingQ, setSubmittingQ] = useState(false);

  // Answer state keyed by questionId
  const [answerDraft, setAnswerDraft] = useState<Record<string, string>>({});
  const [replyParent, setReplyParent] = useState<Record<string, EnrichedAnswer | null>>({});
  const [reportTarget, setReportTarget] = useState<{
    type: "question" | "answer";
    id: string;
  } | null>(null);

  const loadQuestions = useCallback(async () => {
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

    let qQuery = supabase
      .from("questions")
      .select("*, author:profiles(*)")
      .order("created_at", { ascending: false })
      .limit(50);

    if (subjectFilter !== "All") qQuery = qQuery.eq("subject", subjectFilter);
    if (statusFilter === "resolved") qQuery = qQuery.eq("is_resolved", true);
    if (statusFilter === "open") qQuery = qQuery.eq("is_resolved", false);

    const { data: qRows } = await qQuery;
    const list = (qRows || []) as Question[];
    if (list.length === 0) {
      setQuestions([]);
      setLoading(false);
      return;
    }

    const qIds = list.map((q) => q.id);
    const { data: aRows } = await supabase
      .from("answers")
      .select("*, author:profiles(*)")
      .in("question_id", qIds)
      .order("created_at", { ascending: true });

    const ansList = (aRows || []) as Answer[];
    const aIds = ansList.map((a) => a.id);
    const { data: helpfulRows } =
      aIds.length > 0
        ? await supabase.from("answer_helpful").select("*").in("answer_id", aIds)
        : { data: [] };

    const enriched: EnrichedQuestion[] = list.map((q) => ({
      ...q,
      answers: ansList
        .filter((a) => a.question_id === q.id)
        .map((a) => {
          const h = (helpfulRows || []).filter((r) => r.answer_id === a.id);
          return {
            ...a,
            helpfulCount: h.length,
            isHelpful: h.some((r) => r.user_id === user.id),
          };
        }),
    }));

    setQuestions(enriched);
    setLoading(false);
  }, [subjectFilter, statusFilter]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  async function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !title.trim() || !description.trim()) return;
    setSubmittingQ(true);
    try {
      let attachmentUrl = "";
      let attachmentName = "";
      if (file) {
        const up = await uploadUserFile("attachments", userId, file);
        attachmentUrl = up.url;
        attachmentName = up.name;
      }
      const supabase = createClient();
      const { data, error } = await supabase
        .from("questions")
        .insert({
          author_id: userId,
          title: title.trim(),
          description: description.trim(),
          subject,
          attachment_url: attachmentUrl,
          attachment_name: attachmentName,
        })
        .select("id")
        .single();
      if (!error && data) {
        setTitle("");
        setDescription("");
        setFile(null);
        setShowAsk(false);
        setExpandedId(data.id);
        loadQuestions();
      }
    } finally {
      setSubmittingQ(false);
    }
  }

  async function handleSubmitAnswer(e: React.FormEvent, questionId: string) {
    e.preventDefault();
    const text = (answerDraft[questionId] || "").trim();
    if (!userId || !text) return;
    const parent = replyParent[questionId] || null;
    const supabase = createClient();
    const { error } = await supabase.from("answers").insert({
      question_id: questionId,
      author_id: userId,
      parent_id: parent ? parent.id : null,
      content: text,
    });
    if (!error) {
      setAnswerDraft((prev) => ({ ...prev, [questionId]: "" }));
      setReplyParent((prev) => ({ ...prev, [questionId]: null }));
      loadQuestions();
    }
  }

  async function toggleAnswerHelpful(ans: EnrichedAnswer) {
    if (!userId) return;
    const supabase = createClient();
    if (ans.isHelpful) {
      await supabase
        .from("answer_helpful")
        .delete()
        .eq("answer_id", ans.id)
        .eq("user_id", userId);
    } else {
      await supabase.from("answer_helpful").insert({ answer_id: ans.id, user_id: userId });
    }
    loadQuestions();
  }

  async function acceptAnswer(question: EnrichedQuestion, ansId: string) {
    if (!userId || question.author_id !== userId) return;
    const supabase = createClient();
    await supabase
      .from("answers")
      .update({ is_accepted: false })
      .eq("question_id", question.id);
    await supabase.from("answers").update({ is_accepted: true }).eq("id", ansId);
    await supabase
      .from("questions")
      .update({ accepted_answer_id: ansId, is_resolved: true })
      .eq("id", question.id);
    loadQuestions();
  }

  const visible = questions.filter((q) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      q.title.toLowerCase().includes(s) ||
      q.description.toLowerCase().includes(s) ||
      q.subject.toLowerCase().includes(s)
    );
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl border border-[#ECE7E8] p-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#681C32]">
              <HelpCircle className="w-4 h-4" />
              <span>Grow Together</span>
            </div>
            <h1 className="text-2xl font-bold text-[#252525] mt-1">Ask & Learn</h1>
            <p className="text-sm text-[#777777]">
              Ask doubts, share clear explanations, mark helpful answers, and accept solutions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAsk((v) => !v)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] shrink-0"
          >
            {showAsk ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showAsk ? "Close" : "Ask a Question"}</span>
          </button>
        </div>

        {showAsk && (
          <form
            onSubmit={handleAskSubmit}
            className="bg-white rounded-3xl border border-[#ECE7E8] p-6 space-y-4 shadow-sm"
          >
            <h2 className="text-base font-bold text-[#252525]">Ask the Learning Community</h2>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Summarize your question clearly..."
                className="sm:col-span-2 rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
              />
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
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
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what you've tried and where you got stuck..."
              className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5F5F5] hover:bg-[#F3E8EC] text-xs font-semibold cursor-pointer">
                <FileText className="w-4 h-4 text-[#681C32]" />
                <span>{file ? file.name : "Attach screenshot or PDF (optional)"}</span>
                <input
                  type="file"
                  accept="image/*,.pdf,.txt,.md"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
              <button
                type="submit"
                disabled={submittingQ}
                className="px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] disabled:opacity-60"
              >
                {submittingQ ? "Posting..." : "Post Question"}
              </button>
            </div>
          </form>
        )}

        {/* Filters */}
        <div className="bg-white rounded-3xl border border-[#ECE7E8] p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions or subjects..."
              className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] pl-10 pr-4 py-2 text-sm"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3 py-2 text-sm"
          >
            <option value="All">All Subjects</option>
            {LEARNING_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "open" | "resolved")}
            className="rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3 py-2 text-sm"
          >
            <option value="all">All Status</option>
            <option value="open">Needs Answer</option>
            <option value="resolved">Solved</option>
          </select>
        </div>

        {/* Questions List */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-3xl border border-[#ECE7E8] p-6 h-36 animate-pulse" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#ECE7E8] p-10 text-center text-sm text-[#777777]">
            No questions found. Ask a question to get help from the community!
          </div>
        ) : (
          <div className="space-y-4">
            {visible.map((q) => {
              const isOpen = expandedId === q.id;
              const topAnswers = q.answers.filter((a) => !a.parent_id);
              return (
                <article
                  key={q.id}
                  className="bg-white rounded-3xl border border-[#ECE7E8] p-5 sm:p-6 space-y-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F3E8EC] text-[#681C32] text-[11px] font-semibold">
                          {q.subject}
                        </span>
                        {q.is_resolved && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Solved</span>
                          </span>
                        )}
                        <span className="text-xs text-[#777777]">{timeAgo(q.created_at)}</span>
                      </div>
                      <h2 className="text-lg font-bold text-[#252525]">{q.title}</h2>
                    </div>

                    {q.author_id !== userId && (
                      <button
                        type="button"
                        onClick={() => setReportTarget({ type: "question", id: q.id })}
                        aria-label="Report question"
                        className="p-1.5 rounded-lg text-[#777777] hover:bg-[#F3E8EC] hover:text-[#681C32]"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-[#252525] whitespace-pre-wrap leading-relaxed">
                    {q.description}
                  </p>

                  {q.attachment_url && (
                    <a
                      href={q.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF8F8] border border-[#ECE7E8] text-xs font-semibold text-[#681C32]"
                    >
                      <FileText className="w-4 h-4" />
                      <span>{q.attachment_name || "View attachment"}</span>
                    </a>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F2EEF0]">
                    <Link
                      href={`/profile/${q.author?.username || ""}`}
                      className="flex items-center gap-2 text-xs text-[#777777] hover:text-[#681C32]"
                    >
                      <Avatar
                        src={q.author?.avatar_url}
                        name={q.author?.full_name || q.author?.username}
                        size="xs"
                      />
                      <span>
                        Asked by{" "}
                        <strong className="text-[#252525]">
                          {q.author?.full_name || q.author?.username}
                        </strong>
                      </span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : q.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#F3E8EC] text-[#681C32] text-xs font-semibold hover:bg-[#EBD8DF]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>
                        {isOpen ? "Hide Answers" : `View Answers (${topAnswers.length})`}
                      </span>
                    </button>
                  </div>

                  {isOpen && (
                    <div className="pt-3 border-t border-[#F2EEF0] space-y-4">
                      {topAnswers.length === 0 ? (
                        <p className="text-xs text-[#777777]">
                          No answers yet. Share what you know to help!
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {topAnswers.map((ans) => {
                            const replies = q.answers.filter((r) => r.parent_id === ans.id);
                            return (
                              <div
                                key={ans.id}
                                className={`rounded-2xl p-4 border space-y-2.5 ${
                                  ans.is_accepted
                                    ? "bg-emerald-50/40 border-emerald-200"
                                    : "bg-[#FAF8F8] border-[#ECE7E8]"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <Avatar
                                      src={ans.author?.avatar_url}
                                      name={ans.author?.full_name || ans.author?.username}
                                      size="xs"
                                    />
                                    <span className="text-xs font-semibold text-[#252525]">
                                      {ans.author?.full_name || ans.author?.username}
                                    </span>
                                    <span className="text-[11px] text-[#777777]">
                                      {timeAgo(ans.created_at)}
                                    </span>
                                    {ans.is_accepted && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-semibold">
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Accepted Answer</span>
                                      </span>
                                    )}
                                  </div>
                                  {ans.author_id !== userId && (
                                    <button
                                      type="button"
                                      onClick={() => setReportTarget({ type: "answer", id: ans.id })}
                                      className="text-[#777777] hover:text-[#681C32]"
                                    >
                                      <Flag className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>

                                <p className="text-sm text-[#252525] whitespace-pre-wrap">
                                  {ans.content}
                                </p>

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => toggleAnswerHelpful(ans)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium ${
                                      ans.isHelpful
                                        ? "bg-[#681C32] text-white"
                                        : "bg-white border border-[#E5E0E2] text-[#252525]"
                                    }`}
                                  >
                                    <Lightbulb className="w-3.5 h-3.5" />
                                    <span>Helpful! ({ans.helpfulCount})</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReplyParent((prev) => ({ ...prev, [q.id]: ans }))
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E5E0E2] text-xs font-medium text-[#252525]"
                                  >
                                    <Reply className="w-3.5 h-3.5" />
                                    <span>Reply</span>
                                  </button>
                                  {q.author_id === userId && !ans.is_accepted && (
                                    <button
                                      type="button"
                                      onClick={() => acceptAnswer(q, ans.id)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Accept Answer</span>
                                    </button>
                                  )}
                                </div>

                                {replies.length > 0 && (
                                  <div className="ml-6 space-y-2 pt-2 border-t border-[#ECE7E8]">
                                    {replies.map((rep) => (
                                      <div key={rep.id} className="text-xs text-[#252525]">
                                        <span className="font-semibold">
                                          {rep.author?.full_name || rep.author?.username}:{" "}
                                        </span>
                                        <span>{rep.content}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <form onSubmit={(e) => handleSubmitAnswer(e, q.id)} className="space-y-2">
                        {replyParent[q.id] && (
                          <div className="flex items-center justify-between text-xs bg-[#F3E8EC] text-[#681C32] px-3 py-1 rounded-lg">
                            <span>
                              Replying to @{replyParent[q.id]?.author?.username}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setReplyParent((prev) => ({ ...prev, [q.id]: null }))
                              }
                              className="underline"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={answerDraft[q.id] || ""}
                            onChange={(e) =>
                              setAnswerDraft((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder={
                              replyParent[q.id]
                                ? "Write a reply to this answer..."
                                : "Write a helpful answer..."
                            }
                            className="flex-1 rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm"
                          />
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#681C32] text-white text-xs font-semibold hover:bg-[#531527]"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Post</span>
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {reportTarget && (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          onClose={() => setReportTarget(null)}
        />
      )}
    </AppShell>
  );
}
