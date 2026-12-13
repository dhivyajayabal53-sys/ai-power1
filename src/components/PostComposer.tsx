"use client";

import { useState } from "react";
import { Image as ImageIcon, Video, FileText, Link2, Smile, Send, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { uploadUserFile } from "@/lib/upload";
import { POSITIVE_EMOJIS } from "@/lib/constants";
import { extractHashtags } from "@/lib/format";
import type { PostType } from "@/types/database";

interface PostComposerProps {
  userId: string;
  communityId?: string;
  placeholder?: string;
  onPostCreated: () => void;
}

export function PostComposer({
  userId,
  communityId,
  placeholder = "Share what you learned today, a study tip, or a project update... (#python #ai)",
  onPostCreated,
}: PostComposerProps) {
  const [content, setContent] = useState("");
  const [postType, setPostType] = useState<PostType>("text");
  const [file, setFile] = useState<File | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>, expected: PostType) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setFile(picked);
    setPostType(expected);
    setShowLinkInput(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() && !file && !linkUrl.trim()) {
      setError("Write something or attach media/link before posting.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      let mediaUrl = "";
      let mediaName = "";
      let mediaMime = "";
      let finalType: PostType = postType;

      if (file) {
        const uploaded = await uploadUserFile("post-media", userId, file);
        mediaUrl = uploaded.url;
        mediaName = uploaded.name;
        mediaMime = uploaded.mime;
      } else if (showLinkInput && linkUrl.trim()) {
        finalType = "link";
      } else {
        finalType = "text";
      }

      const supabase = createClient();
      const { error: insertErr } = await supabase.from("posts").insert({
        author_id: userId,
        community_id: communityId || null,
        content: content.trim(),
        post_type: finalType,
        media_url: mediaUrl,
        media_name: mediaName,
        media_mime: mediaMime,
        link_url: finalType === "link" ? linkUrl.trim() : "",
        link_title: finalType === "link" ? linkTitle.trim() : "",
        hashtags: extractHashtags(content),
      });

      if (insertErr) throw insertErr;

      setContent("");
      setFile(null);
      setLinkUrl("");
      setLinkTitle("");
      setShowLinkInput(false);
      setPostType("text");
      onPostCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish post.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-3xl border border-[#ECE7E8] p-5 shadow-sm space-y-3.5"
    >
      <textarea
        rows={3}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-2xl border border-[#E5E0E2] bg-[#FAF8F8] px-4 py-3 text-sm text-[#252525] placeholder:text-[#777777] focus:outline-none focus:border-[#681C32]"
      />

      {file && (
        <div className="flex items-center justify-between rounded-xl bg-[#F3E8EC] px-3.5 py-2 text-xs text-[#681C32]">
          <span className="truncate font-medium">
            Attached ({postType}): {file.name}
          </span>
          <button
            type="button"
            onClick={() => {
              setFile(null);
              setPostType("text");
            }}
            aria-label="Remove attachment"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {showLinkInput && (
        <div className="grid sm:grid-cols-2 gap-2.5 bg-[#FAF8F8] p-3 rounded-2xl border border-[#ECE7E8]">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://useful-learning-resource.com"
            className="rounded-xl border border-[#E5E0E2] bg-white px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
            placeholder="Link title (optional)"
            className="rounded-xl border border-[#E5E0E2] bg-white px-3 py-2 text-xs"
          />
        </div>
      )}

      {showEmojis && (
        <div className="flex flex-wrap gap-1.5 bg-[#FAF8F8] p-2.5 rounded-2xl border border-[#ECE7E8]">
          {POSITIVE_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setContent((c) => c + emoji)}
              className="px-2 py-1 rounded-lg hover:bg-white text-base"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F5F5] hover:bg-[#F3E8EC] text-xs font-medium text-[#252525] cursor-pointer">
            <ImageIcon className="w-4 h-4 text-[#681C32]" />
            <span>Photo</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileChange(e, "image")}
            />
          </label>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F5F5] hover:bg-[#F3E8EC] text-xs font-medium text-[#252525] cursor-pointer">
            <Video className="w-4 h-4 text-[#681C32]" />
            <span>Video</span>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => handleFileChange(e, "video")}
            />
          </label>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F5F5] hover:bg-[#F3E8EC] text-xs font-medium text-[#252525] cursor-pointer">
            <FileText className="w-4 h-4 text-[#681C32]" />
            <span>PDF/Doc</span>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => handleFileChange(e, "document")}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setShowLinkInput((v) => !v);
              setFile(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F5F5] hover:bg-[#F3E8EC] text-xs font-medium text-[#252525]"
          >
            <Link2 className="w-4 h-4 text-[#681C32]" />
            <span>Link</span>
          </button>
          <button
            type="button"
            onClick={() => setShowEmojis((v) => !v)}
            aria-label="Add emoji"
            className="p-1.5 rounded-xl bg-[#F5F5F5] hover:bg-[#F3E8EC] text-[#681C32]"
          >
            <Smile className="w-4 h-4" />
          </button>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#681C32] text-white text-xs sm:text-sm font-semibold hover:bg-[#531527] disabled:opacity-60"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{submitting ? "Sharing..." : "Share What You Know"}</span>
        </button>
      </div>
    </form>
  );
}
