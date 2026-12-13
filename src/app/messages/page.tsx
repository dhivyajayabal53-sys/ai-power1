"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCheck,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Send,
  ShieldCheck,
  Smile,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { createClient } from "@/lib/supabase/client";
import { uploadUserFile } from "@/lib/upload";
import { POSITIVE_EMOJIS } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import type { Conversation, Message, Profile } from "@/types/database";

function MessagesContent() {
  const searchParams = useSearchParams();
  const initialConvId = searchParams.get("c");

  const [userId, setUserId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConvId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [showEmojis, setShowEmojis] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data: convRows } = await supabase
      .from("conversations")
      .select("*")
      .or(`user_one.eq.${user.id},user_two.eq.${user.id}`)
      .order("last_message_at", { ascending: false });

    const list = (convRows || []) as Conversation[];
    const otherIds = list.map((c) => (c.user_one === user.id ? c.user_two : c.user_one));
    const { data: profs } =
      otherIds.length > 0
        ? await supabase.from("profiles").select("*").in("id", otherIds)
        : { data: [] };

    const profMap = new Map(((profs || []) as Profile[]).map((p) => [p.id, p]));
    const enriched = list.map((c) => ({
      ...c,
      other_user: profMap.get(c.user_one === user.id ? c.user_two : c.user_one),
    }));

    setConversations(enriched);
    if (!activeId && enriched.length > 0) {
      setActiveId(enriched[0].id);
    }
  }, [activeId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadMessages = useCallback(
    async (convId: string) => {
      if (!userId) return;
      const supabase = createClient();
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", convId)
        .order("created_at", { ascending: true });

      const msgs = (data as Message[]) || [];
      setMessages(msgs);

      // Mark unread messages from the other user as read
      const unreadIds = msgs
        .filter((m) => m.sender_id !== userId && !m.read_at)
        .map((m) => m.id);
      if (unreadIds.length > 0) {
        await supabase
          .from("messages")
          .update({ read_at: new Date().toISOString() })
          .in("id", unreadIds);
      }
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    },
    [userId]
  );

  useEffect(() => {
    if (!activeId || !userId) return;
    loadMessages(activeId);

    const supabase = createClient();
    const channel = supabase
      .channel(`conv-${activeId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${activeId}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) =>
            prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
          );
          if (newMsg.sender_id !== userId) {
            supabase
              .from("messages")
              .update({ read_at: new Date().toISOString() })
              .eq("id", newMsg.id);
          }
          setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeId, userId, loadMessages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !activeId || (!text.trim() && !file)) return;
    setSending(true);
    setError("");
    try {
      let attachmentUrl = "";
      let attachmentName = "";
      let attachmentType = "";
      if (file) {
        const up = await uploadUserFile("attachments", userId, file);
        attachmentUrl = up.url;
        attachmentName = up.name;
        attachmentType = up.mime;
      }

      const supabase = createClient();
      const { error: sendErr } = await supabase.from("messages").insert({
        conversation_id: activeId,
        sender_id: userId,
        content: text.trim(),
        attachment_url: attachmentUrl,
        attachment_name: attachmentName,
        attachment_type: attachmentType,
      });

      if (sendErr) throw sendErr;
      setText("");
      setFile(null);
      setShowEmojis(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Message blocked by privacy or minor-safety settings."
      );
    } finally {
      setSending(false);
    }
  }

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#F3E8EC]/80 border border-[#E5CCD5] px-4 py-2.5 text-xs text-[#681C32] flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>
          NIVO Safe Messaging: Under-18 learners can only message connected accounts, and you can
          adjust DM permissions anytime in Settings.
        </span>
      </div>

      <div className="bg-white rounded-3xl border border-[#ECE7E8] overflow-hidden grid md:grid-cols-12 min-h-[540px] shadow-sm">
        {/* Conversation List */}
        <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#ECE7E8] flex flex-col">
          <div className="p-4 border-b border-[#ECE7E8] flex items-center justify-between">
            <h1 className="text-base font-bold text-[#252525]">Messages</h1>
            <Link
              href="/connections"
              className="text-xs font-semibold text-[#681C32] hover:underline"
            >
              + New Chat
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#F2EEF0]">
            {conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#777777] space-y-2">
                <MessageCircle className="w-7 h-7 text-[#681C32] mx-auto opacity-70" />
                <p>No conversations yet.</p>
                <Link
                  href="/connections"
                  className="inline-block text-[#681C32] font-semibold hover:underline"
                >
                  Connect with learners to chat
                </Link>
              </div>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`w-full text-left p-3.5 flex items-center gap-3 hover:bg-[#FAF8F8] transition-colors ${
                    c.id === activeId ? "bg-[#F3E8EC]/70" : ""
                  }`}
                >
                  <Avatar
                    src={c.other_user?.avatar_url}
                    name={c.other_user?.full_name || c.other_user?.username}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#252525] truncate">
                      {c.other_user?.full_name || c.other_user?.username || "Learner"}
                    </p>
                    <p className="text-[11px] text-[#777777] truncate">
                      @{c.other_user?.username} · {timeAgo(c.last_message_at)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Chat Thread */}
        <section className="md:col-span-8 flex flex-col h-[540px]">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-sm text-[#777777]">
              Select a conversation or start a chat from Connections.
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-[#ECE7E8] flex items-center justify-between">
                <Link
                  href={`/profile/${activeConv.other_user?.username || ""}`}
                  className="flex items-center gap-3"
                >
                  <Avatar
                    src={activeConv.other_user?.avatar_url}
                    name={activeConv.other_user?.full_name || activeConv.other_user?.username}
                    size="sm"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#252525]">
                      {activeConv.other_user?.full_name || activeConv.other_user?.username}
                    </p>
                    <p className="text-xs text-[#777777]">@{activeConv.other_user?.username}</p>
                  </div>
                </Link>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8F8]">
                {messages.map((m) => {
                  const mine = m.sender_id === userId;
                  const isImg = m.attachment_type?.startsWith("image/");
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm space-y-1.5 ${
                          mine
                            ? "bg-[#681C32] text-white rounded-br-sm"
                            : "bg-white border border-[#ECE7E8] text-[#252525] rounded-bl-sm"
                        }`}
                      >
                        {m.content && <p className="whitespace-pre-wrap">{m.content}</p>}
                        {m.attachment_url && isImg && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.attachment_url}
                            alt={m.attachment_name || "Shared image"}
                            className="rounded-xl max-h-56 object-cover"
                          />
                        )}
                        {m.attachment_url && !isImg && (
                          <a
                            href={m.attachment_url}
                            target="_blank"
                            rel="noreferrer"
                            className={`inline-flex items-center gap-1.5 text-xs underline ${
                              mine ? "text-[#F3E8EC]" : "text-[#681C32]"
                            }`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{m.attachment_name || "Download document"}</span>
                          </a>
                        )}
                        <div
                          className={`flex items-center justify-end gap-1 text-[10px] ${
                            mine ? "text-[#F3E8EC]" : "text-[#777777]"
                          }`}
                        >
                          <span>{timeAgo(m.created_at)}</span>
                          {mine && m.read_at && <CheckCheck className="w-3 h-3" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              <form onSubmit={handleSend} className="p-3.5 border-t border-[#ECE7E8] space-y-2 bg-white">
                {file && (
                  <div className="flex items-center justify-between text-xs bg-[#F3E8EC] text-[#681C32] px-3 py-1.5 rounded-xl">
                    <span className="truncate">{file.name}</span>
                    <button type="button" onClick={() => setFile(null)}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {showEmojis && (
                  <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-[#FAF8F8] border border-[#ECE7E8]">
                    {POSITIVE_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setText((t) => t + emoji)}
                        className="px-1.5 py-0.5 hover:bg-white rounded text-base"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
                {error && <p className="text-xs text-red-600">{error}</p>}
                <div className="flex items-center gap-2">
                  <label className="p-2 rounded-xl bg-[#F5F5F5] hover:bg-[#F3E8EC] text-[#681C32] cursor-pointer">
                    <ImageIcon className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*,.pdf,.doc,.docx,.txt"
                      className="hidden"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowEmojis((v) => !v)}
                    className="p-2 rounded-xl bg-[#F5F5F5] hover:bg-[#F3E8EC] text-[#681C32]"
                    aria-label="Add emoji"
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Write an encouraging message..."
                    className="flex-1 rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm focus:outline-none focus:border-[#681C32]"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="px-4 py-2 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] disabled:opacity-60"
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="bg-white rounded-3xl border border-[#ECE7E8] h-96 animate-pulse" />}>
        <MessagesContent />
      </Suspense>
    </AppShell>
  );
}
