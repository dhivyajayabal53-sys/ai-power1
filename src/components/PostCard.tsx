"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Bookmark,
  ExternalLink,
  FileText,
  Flag,
  MessageSquare,
  Pencil,
  Send,
  Share2,
  Trash2,
  Check,
  Reply,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { REACTION_OPTIONS } from "@/lib/constants";
import { extractHashtags, timeAgo } from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { ReportModal } from "@/components/ReportModal";
import type { Post, PostComment, PostReaction, ReactionType } from "@/types/database";

export interface EnrichedPost extends Post {
  reactions: PostReaction[];
  comments: PostComment[];
  isBookmarked: boolean;
}

interface PostCardProps {
  post: EnrichedPost;
  currentUserId: string;
  onUpdated?: () => void;
  onHashtagClick?: (tag: string) => void;
}

export function PostCard({
  post,
  currentUserId,
  onUpdated,
  onHashtagClick,
}: PostCardProps) {
  const [reactions, setReactions] = useState<PostReaction[]>(post.reactions || []);
  const [comments, setComments] = useState<PostComment[]>(post.comments || []);
  const [bookmarked, setBookmarked] = useState(post.isBookmarked);
  const [shareCount, setShareCount] = useState(post.share_count || 0);
  const [copiedShare, setCopiedShare] = useState(false);

  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const [postingComment, setPostingComment] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [reporting, setReporting] = useState(false);

  if (deleted) return null;

  const isAuthor = post.author_id === currentUserId;
  const myReaction = reactions.find((r) => r.user_id === currentUserId);

  async function handleReaction(type: ReactionType) {
    const supabase = createClient();
    if (myReaction) {
      if (myReaction.reaction_type === type) {
        await supabase.from("post_reactions").delete().eq("id", myReaction.id);
        setReactions((prev) => prev.filter((r) => r.id !== myReaction.id));
        return;
      }
      const { data } = await supabase
        .from("post_reactions")
        .update({ reaction_type: type })
        .eq("id", myReaction.id)
        .select("*")
        .single();
      if (data) {
        setReactions((prev) => prev.map((r) => (r.id === myReaction.id ? (data as PostReaction) : r)));
      }
    } else {
      const { data } = await supabase
        .from("post_reactions")
        .insert({ post_id: post.id, user_id: currentUserId, reaction_type: type })
        .select("*")
        .single();
      if (data) setReactions((prev) => [...prev, data as PostReaction]);
    }
  }

  async function handleBookmark() {
    const supabase = createClient();
    if (bookmarked) {
      await supabase
        .from("bookmarks")
        .delete()
        .eq("user_id", currentUserId)
        .eq("target_type", "post")
        .eq("target_id", post.id);
      setBookmarked(false);
    } else {
      await supabase.from("bookmarks").insert({
        user_id: currentUserId,
        target_type: "post",
        target_id: post.id,
      });
      setBookmarked(true);
    }
  }

  async function handleShare() {
    const shareUrl = `${window.location.origin}/home?post=${post.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
    const supabase = createClient();
    await supabase
      .from("posts")
      .update({ share_count: shareCount + 1 })
      .eq("id", post.id);
    setShareCount((c) => c + 1);
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("post_comments")
        .insert({
          post_id: post.id,
          author_id: currentUserId,
          parent_id: replyTo ? replyTo.id : null,
          content: commentText.trim(),
        })
        .select("*, author:profiles(*)")
        .single();
      if (error) throw error;
      if (data) {
        setComments((prev) => [...prev, data as PostComment]);
        setCommentText("");
        setReplyTo(null);
      }
    } finally {
      setPostingComment(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    const supabase = createClient();
    await supabase.from("post_comments").delete().eq("id", commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId && c.parent_id !== commentId));
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("posts")
        .update({
          content: editContent.trim(),
          hashtags: extractHashtags(editContent),
          updated_at: new Date().toISOString(),
        })
        .eq("id", post.id);
      if (!error) {
        post.content = editContent.trim();
        post.hashtags = extractHashtags(editContent);
        setEditing(false);
        onUpdated?.();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeletePost() {
    const supabase = createClient();
    const { error } = await supabase.from("posts").delete().eq("id", post.id);
    if (!error) {
      setDeleted(true);
      onUpdated?.();
    }
  }

  const topComments = comments.filter((c) => !c.parent_id);

  return (
    <article className="bg-white rounded-3xl border border-[#ECE7E8] p-5 sm:p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link href={`/profile/${post.author?.username || ""}`}>
            <Avatar
              src={post.author?.avatar_url}
              name={post.author?.full_name || post.author?.username}
              size="md"
            />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/profile/${post.author?.username || ""}`}
                className="text-sm font-semibold text-[#252525] hover:text-[#681C32] truncate"
              >
                {post.author?.full_name || post.author?.username || "Learner"}
              </Link>
              <span className="text-xs text-[#777777]">@{post.author?.username}</span>
              {post.community && (
                <Link
                  href={`/communities/${post.community.slug}`}
                  className="px-2 py-0.5 rounded-full bg-[#F3E8EC] text-[#681C32] text-[11px] font-medium"
                >
                  {post.community.name}
                </Link>
              )}
            </div>
            <p className="text-xs text-[#777777] truncate">
              {post.author?.education_or_profession
                ? `${post.author.education_or_profession} · `
                : ""}
              {timeAgo(post.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {isAuthor ? (
            <>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                aria-label="Edit post"
                className="p-1.5 rounded-lg text-[#777777] hover:bg-[#F5F5F5] hover:text-[#681C32]"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleDeletePost}
                aria-label="Delete post"
                className="p-1.5 rounded-lg text-[#777777] hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setReporting(true)}
              aria-label="Report post"
              className="p-1.5 rounded-lg text-[#777777] hover:bg-[#F3E8EC] hover:text-[#681C32]"
            >
              <Flag className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {editing ? (
        <form onSubmit={handleSaveEdit} className="space-y-2">
          <textarea
            rows={3}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#681C32]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E0E2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#681C32] text-white"
            >
              {savingEdit ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      ) : (
        post.content && (
          <p className="text-sm text-[#252525] leading-relaxed whitespace-pre-wrap">{post.content}</p>
        )
      )}

      {/* Hashtags */}
      {post.hashtags && post.hashtags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {post.hashtags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onHashtagClick?.(tag)}
              className="text-xs font-medium text-[#681C32] bg-[#F3E8EC]/70 hover:bg-[#F3E8EC] px-2.5 py-0.5 rounded-full"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Attachments */}
      {post.post_type === "image" && post.media_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={post.media_url}
          alt={post.media_name || "Shared learning visual"}
          loading="lazy"
          className="rounded-2xl w-full max-h-[460px] object-cover border border-[#ECE7E8]"
        />
      )}

      {post.post_type === "video" && post.media_url && (
        <video
          src={post.media_url}
          controls
          preload="metadata"
          className="rounded-2xl w-full max-h-[440px] bg-black border border-[#ECE7E8]"
        />
      )}

      {post.post_type === "document" && post.media_url && (
        <a
          href={post.media_url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF8F8] border border-[#ECE7E8] hover:border-[#681C32]/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#F3E8EC] text-[#681C32] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#252525] truncate">
                {post.media_name || "Study Document (PDF)"}
              </p>
              <p className="text-xs text-[#777777]">Click to open or download</p>
            </div>
          </div>
          <ExternalLink className="w-4 h-4 text-[#681C32] shrink-0" />
        </a>
      )}

      {post.post_type === "link" && post.link_url && (
        <a
          href={post.link_url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF8F8] border border-[#ECE7E8] hover:border-[#681C32]/40 transition-colors"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#681C32] truncate">
              {post.link_title || post.link_url}
            </p>
            <p className="text-xs text-[#777777] truncate">{post.link_url}</p>
          </div>
          <ExternalLink className="w-4 h-4 text-[#681C32] shrink-0 ml-3" />
        </a>
      )}

      {/* Reactions & Actions */}
      <div className="pt-2 border-t border-[#F2EEF0] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {REACTION_OPTIONS.map((opt) => {
            const count = reactions.filter((r) => r.reaction_type === opt.type).length;
            const active = myReaction?.reaction_type === opt.type;
            return (
              <button
                key={opt.type}
                type="button"
                onClick={() => handleReaction(opt.type)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#681C32] text-white"
                    : "bg-[#F5F5F5] text-[#252525] hover:bg-[#F3E8EC] hover:text-[#681C32]"
                }`}
              >
                <span>{opt.emoji}</span>
                <span>{opt.label}</span>
                {count > 0 && <span className="opacity-85">({count})</span>}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#777777] hover:bg-[#F5F5F5] hover:text-[#252525]"
          >
            <MessageSquare className="w-4 h-4" />
            <span>{comments.length}</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#777777] hover:bg-[#F5F5F5] hover:text-[#252525]"
          >
            {copiedShare ? <Check className="w-4 h-4 text-[#681C32]" /> : <Share2 className="w-4 h-4" />}
            <span>{copiedShare ? "Copied" : shareCount > 0 ? shareCount : "Share"}</span>
          </button>
          <button
            type="button"
            onClick={handleBookmark}
            aria-label="Save for Learning"
            title="Save for Learning"
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
              bookmarked
                ? "bg-[#F3E8EC] text-[#681C32]"
                : "text-[#777777] hover:bg-[#F5F5F5] hover:text-[#252525]"
            }`}
          >
            <Bookmark className={`w-4 h-4 ${bookmarked ? "fill-current" : ""}`} />
            <span className="hidden sm:inline">{bookmarked ? "Saved" : "Save"}</span>
          </button>
        </div>
      </div>

      {/* Comments Drawer */}
      {showComments && (
        <div className="pt-3 border-t border-[#F2EEF0] space-y-3">
          {topComments.length === 0 ? (
            <p className="text-xs text-[#777777]">Join the discussion — be the first to comment!</p>
          ) : (
            <div className="space-y-2.5">
              {topComments.map((comment) => {
                const replies = comments.filter((r) => r.parent_id === comment.id);
                return (
                  <div key={comment.id} className="space-y-2">
                    <div className="flex items-start gap-2.5 bg-[#FAF8F8] rounded-2xl p-3">
                      <Avatar
                        src={comment.author?.avatar_url}
                        name={comment.author?.full_name || comment.author?.username}
                        size="xs"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={`/profile/${comment.author?.username || ""}`}
                            className="text-xs font-semibold text-[#252525] hover:text-[#681C32]"
                          >
                            {comment.author?.full_name || comment.author?.username}
                          </Link>
                          <span className="text-[11px] text-[#777777]">
                            {timeAgo(comment.created_at)}
                          </span>
                        </div>
                        <p className="text-xs text-[#252525] mt-1">{comment.content}</p>
                        <div className="flex items-center gap-3 mt-1.5">
                          <button
                            type="button"
                            onClick={() => setReplyTo(comment)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#681C32] hover:underline"
                          >
                            <Reply className="w-3 h-3" />
                            <span>Reply</span>
                          </button>
                          {comment.author_id === currentUserId && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(comment.id)}
                              className="text-[11px] text-[#777777] hover:text-red-600"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {replies.map((rep) => (
                      <div
                        key={rep.id}
                        className="ml-8 flex items-start gap-2 bg-[#FAF8F8] rounded-2xl p-2.5 border-l-2 border-[#681C32]/30"
                      >
                        <Avatar
                          src={rep.author?.avatar_url}
                          name={rep.author?.full_name || rep.author?.username}
                          size="xs"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#252525]">
                              {rep.author?.full_name || rep.author?.username}
                            </span>
                            <span className="text-[11px] text-[#777777]">
                              {timeAgo(rep.created_at)}
                            </span>
                          </div>
                          <p className="text-xs text-[#252525] mt-0.5">{rep.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleCommentSubmit} className="space-y-2">
            {replyTo && (
              <div className="flex items-center justify-between text-xs text-[#681C32] bg-[#F3E8EC] px-3 py-1 rounded-lg">
                <span>Replying to @{replyTo.author?.username}</span>
                <button type="button" onClick={() => setReplyTo(null)} className="underline">
                  Cancel
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write an encouraging comment or insight..."
                className="flex-1 rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-xs focus:outline-none focus:border-[#681C32]"
              />
              <button
                type="submit"
                disabled={postingComment || !commentText.trim()}
                className="p-2 rounded-xl bg-[#681C32] text-white hover:bg-[#531527] disabled:opacity-50"
                aria-label="Send comment"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}

      {reporting && (
        <ReportModal
          targetType="post"
          targetId={post.id}
          targetLabel="post"
          onClose={() => setReporting(false)}
        />
      )}
    </article>
  );
}
