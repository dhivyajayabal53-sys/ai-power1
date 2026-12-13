"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  Camera,
  Edit3,
  Globe,
  Target,
  UserCheck,
  UserPlus,
  MessageCircle,
  Ban,
  Flag,
  Bookmark,
  FileText,
  Sparkles,
  Check,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { uploadUserFile } from "@/lib/upload";
import { parseCsvList, timeAgo } from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { ReportModal } from "@/components/ReportModal";
import type { Connection, Post, Profile } from "@/types/database";

interface ProfileViewProps {
  username?: string;
}

export function ProfileView({ username }: ProfileViewProps) {
  const router = useRouter();
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [bookmarkedPosts, setBookmarkedPosts] = useState<Post[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [connectionsCount, setConnectionsCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [connection, setConnection] = useState<Connection | null>(null);
  const [activeTab, setActiveTab] = useState<"posts" | "bookmarks" | "about">("posts");
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  // Edit form fields
  const [fullName, setFullName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [bio, setBio] = useState("");
  const [educationOrProfession, setEducationOrProfession] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [interestsText, setInterestsText] = useState("");
  const [languagesText, setLanguagesText] = useState("");
  const [goalsText, setGoalsText] = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }
    setViewerId(user.id);

    const query = username
      ? supabase.from("profiles").select("*").eq("username", username).maybeSingle()
      : supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

    const { data: prof } = await query;
    if (!prof) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const p = prof as Profile;
    setProfile(p);
    setFullName(p.full_name);
    setEditUsername(p.username);
    setBio(p.bio || "");
    setEducationOrProfession(p.education_or_profession || "");
    setSkillsText((p.skills || []).join(", "));
    setInterestsText((p.interests || []).join(", "));
    setLanguagesText((p.languages || []).join(", "));
    setGoalsText((p.learning_goals || []).join(", "));

    const [
      { data: userPosts },
      { count: flwrs },
      { count: flwng },
      { count: conns },
      { data: followRow },
      { data: connRow },
    ] = await Promise.all([
      supabase
        .from("posts")
        .select("*")
        .eq("author_id", p.id)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("follows")
        .select("follower_id", { count: "exact", head: true })
        .eq("following_id", p.id),
      supabase
        .from("follows")
        .select("following_id", { count: "exact", head: true })
        .eq("follower_id", p.id),
      supabase
        .from("connections")
        .select("id", { count: "exact", head: true })
        .eq("status", "accepted")
        .or(`requester_id.eq.${p.id},recipient_id.eq.${p.id}`),
      user.id !== p.id
        ? supabase
            .from("follows")
            .select("*")
            .eq("follower_id", user.id)
            .eq("following_id", p.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      user.id !== p.id
        ? supabase
            .from("connections")
            .select("*")
            .or(
              `and(requester_id.eq.${user.id},recipient_id.eq.${p.id}),and(requester_id.eq.${p.id},recipient_id.eq.${user.id})`
            )
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    setPosts((userPosts as Post[]) || []);
    setFollowersCount(flwrs || 0);
    setFollowingCount(flwng || 0);
    setConnectionsCount(conns || 0);
    setIsFollowing(Boolean(followRow));
    setConnection((connRow as Connection) || null);

    if (user.id === p.id) {
      const { data: bmarks } = await supabase
        .from("bookmarks")
        .select("target_id")
        .eq("user_id", user.id)
        .eq("target_type", "post");
      const ids = (bmarks || []).map((b) => b.target_id);
      if (ids.length > 0) {
        const { data: savedPosts } = await supabase
          .from("posts")
          .select("*, author:profiles(*)")
          .in("id", ids)
          .order("created_at", { ascending: false });
        setBookmarkedPosts((savedPosts as Post[]) || []);
      } else {
        setBookmarkedPosts([]);
      }
    }

    setLoading(false);
  }, [username]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const isOwnProfile = Boolean(viewerId && profile && viewerId === profile.id);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !viewerId || !profile) return;
    try {
      setStatusMsg("Uploading avatar...");
      const uploaded = await uploadUserFile("avatars", viewerId, file);
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: uploaded.url })
        .eq("id", viewerId);
      if (error) throw error;
      setProfile({ ...profile, avatar_url: uploaded.url });
      setStatusMsg("Profile picture updated!");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !viewerId || !profile) return;
    try {
      setStatusMsg("Uploading cover...");
      const uploaded = await uploadUserFile("covers", viewerId, file);
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ cover_url: uploaded.url })
        .eq("id", viewerId);
      if (error) throw error;
      setProfile({ ...profile, cover_url: uploaded.url });
      setStatusMsg("Cover image updated!");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!viewerId || !profile) return;
    setSaving(true);
    setStatusMsg("");
    try {
      const cleanUsername = editUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (cleanUsername.length < 3) throw new Error("Username must be at least 3 characters.");
      const supabase = createClient();
      const updates = {
        full_name: fullName.trim(),
        username: cleanUsername,
        bio: bio.trim(),
        education_or_profession: educationOrProfession.trim(),
        skills: parseCsvList(skillsText),
        interests: parseCsvList(interestsText),
        languages: parseCsvList(languagesText),
        learning_goals: parseCsvList(goalsText),
      };
      const { error } = await supabase.from("profiles").update(updates).eq("id", viewerId);
      if (error) throw error;
      setProfile({ ...profile, ...updates });
      setEditing(false);
      setStatusMsg("Great Progress! Your profile is updated.");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleFollow() {
    if (!viewerId || !profile) return;
    const supabase = createClient();
    if (isFollowing) {
      await supabase
        .from("follows")
        .delete()
        .eq("follower_id", viewerId)
        .eq("following_id", profile.id);
      setIsFollowing(false);
      setFollowersCount((c) => Math.max(0, c - 1));
    } else {
      await supabase.from("follows").insert({ follower_id: viewerId, following_id: profile.id });
      setIsFollowing(true);
      setFollowersCount((c) => c + 1);
    }
  }

  async function handleConnect() {
    if (!viewerId || !profile) return;
    const supabase = createClient();
    if (!connection) {
      const { data } = await supabase
        .from("connections")
        .insert({ requester_id: viewerId, recipient_id: profile.id, status: "pending" })
        .select("*")
        .single();
      if (data) setConnection(data as Connection);
    } else if (connection.status === "pending" && connection.recipient_id === viewerId) {
      const { data } = await supabase
        .from("connections")
        .update({ status: "accepted" })
        .eq("id", connection.id)
        .select("*")
        .single();
      if (data) {
        setConnection(data as Connection);
        setConnectionsCount((c) => c + 1);
      }
    } else if (connection.status === "pending" && connection.requester_id === viewerId) {
      await supabase.from("connections").delete().eq("id", connection.id);
      setConnection(null);
    }
  }

  async function handleStartMessage() {
    if (!viewerId || !profile) return;
    const supabase = createClient();
    const { data: existing } = await supabase
      .from("conversations")
      .select("id")
      .or(
        `and(user_one.eq.${viewerId},user_two.eq.${profile.id}),and(user_one.eq.${profile.id},user_two.eq.${viewerId})`
      )
      .maybeSingle();

    if (existing) {
      router.push(`/messages?c=${existing.id}`);
      return;
    }

    const { data: created, error } = await supabase
      .from("conversations")
      .insert({ user_one: viewerId, user_two: profile.id })
      .select("id")
      .single();

    if (error) {
      setStatusMsg(
        "Messaging is restricted by privacy or minor-safety settings. Connect first or check settings."
      );
      return;
    }
    router.push(`/messages?c=${created.id}`);
  }

  async function handleBlockUser() {
    if (!viewerId || !profile) return;
    const supabase = createClient();
    await supabase.from("blocks").insert({ blocker_id: viewerId, blocked_id: profile.id });
    setStatusMsg(`Blocked @${profile.username}.`);
    router.push("/home");
  }

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-[#ECE7E8] p-8 animate-pulse space-y-4">
        <div className="h-36 rounded-2xl bg-[#F5F5F5]" />
        <div className="h-6 w-48 rounded bg-[#F5F5F5]" />
        <div className="h-4 w-72 rounded bg-[#F5F5F5]" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="bg-white rounded-3xl border border-[#ECE7E8] p-10 text-center space-y-3">
        <h1 className="text-xl font-bold text-[#252525]">Profile not available</h1>
        <p className="text-sm text-[#777777]">
          This learner profile may be private, restricted, or does not exist.
        </p>
        <Link
          href="/explore"
          className="inline-flex px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold"
        >
          Discover Learners
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-2xl bg-[#F3E8EC] border border-[#E4CBD4] px-4 py-3 text-sm text-[#681C32] flex items-center justify-between">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg("")} aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Card */}
      <section className="bg-white rounded-3xl border border-[#ECE7E8] overflow-hidden shadow-sm">
        {/* Cover Image */}
        <div className="relative h-40 sm:h-52 bg-gradient-to-r from-[#681C32] via-[#7E2841] to-[#F3E8EC]">
          {profile.cover_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.cover_url} alt="Profile cover" className="w-full h-full object-cover" />
          )}
          {isOwnProfile && (
            <label className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 text-[#252525] text-xs font-semibold cursor-pointer hover:bg-white shadow-sm">
              <Camera className="w-3.5 h-3.5 text-[#681C32]" />
              <span>Change cover</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
            </label>
          )}
        </div>

        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 relative z-10">
            <div className="relative inline-block">
              <Avatar
                src={profile.avatar_url}
                name={profile.full_name || profile.username}
                size="xl"
                className="ring-4 ring-white"
              />
              {isOwnProfile && (
                <label
                  title="Update profile picture"
                  className="absolute bottom-0 right-0 h-8 w-8 rounded-full bg-[#681C32] text-white flex items-center justify-center cursor-pointer shadow hover:bg-[#531527]"
                >
                  <Camera className="w-4 h-4" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isOwnProfile ? (
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527]"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>{editing ? "Close Editor" : "Edit Profile"}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={toggleFollow}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                      isFollowing
                        ? "bg-[#F3E8EC] text-[#681C32]"
                        : "bg-[#681C32] text-white hover:bg-[#531527]"
                    }`}
                  >
                    {isFollowing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                    <span>{isFollowing ? "Following" : "Follow"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleConnect}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E5E0E2] bg-white text-sm font-semibold text-[#252525] hover:bg-[#F5F5F5]"
                  >
                    {connection?.status === "accepted" ? (
                      <>
                        <Check className="w-4 h-4 text-[#681C32]" />
                        <span>Connected</span>
                      </>
                    ) : connection?.status === "pending" && connection.recipient_id === viewerId ? (
                      <span>Accept Request</span>
                    ) : connection?.status === "pending" ? (
                      <span>Pending (Cancel)</span>
                    ) : (
                      <span>Connect</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleStartMessage}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E5E0E2] bg-white text-sm font-semibold text-[#252525] hover:bg-[#F5F5F5]"
                  >
                    <MessageCircle className="w-4 h-4 text-[#681C32]" />
                    <span>Message</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBlockUser}
                    title="Block user"
                    className="p-2 rounded-xl border border-[#E5E0E2] text-[#777777] hover:text-red-600 hover:bg-red-50"
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReporting(true)}
                    title="Report user"
                    className="p-2 rounded-xl border border-[#E5E0E2] text-[#777777] hover:text-[#681C32] hover:bg-[#F3E8EC]"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-[#252525]">
                {profile.full_name || profile.username}
              </h1>
              <span className="text-sm text-[#777777]">@{profile.username}</span>
              {profile.age_group === "minor" && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#F3E8EC] text-[#681C32] text-xs font-medium">
                  Student Safety Mode
                </span>
              )}
            </div>
            {profile.education_or_profession && (
              <p className="text-sm font-medium text-[#681C32] flex items-center gap-1.5">
                <Briefcase className="w-4 h-4" />
                <span>{profile.education_or_profession}</span>
              </p>
            )}
            {profile.bio && (
              <p className="text-sm text-[#252525] leading-relaxed max-w-2xl">{profile.bio}</p>
            )}

            <div className="flex flex-wrap gap-5 pt-2 text-sm">
              <span>
                <strong className="text-[#252525]">{posts.length}</strong>{" "}
                <span className="text-[#777777]">Posts</span>
              </span>
              <span>
                <strong className="text-[#252525]">{followersCount}</strong>{" "}
                <span className="text-[#777777]">Followers</span>
              </span>
              <span>
                <strong className="text-[#252525]">{followingCount}</strong>{" "}
                <span className="text-[#777777]">Following</span>
              </span>
              <span>
                <strong className="text-[#252525]">{connectionsCount}</strong>{" "}
                <span className="text-[#777777]">Connections</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Profile Editor */}
      {editing && isOwnProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-3xl border border-[#ECE7E8] p-6 space-y-4 shadow-sm"
        >
          <h2 className="text-lg font-bold text-[#252525]">Edit Your Learning Profile</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#777777] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#777777] mb-1">Username</label>
              <input
                type="text"
                required
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#777777] mb-1">
              Education or Profession
            </label>
            <input
              type="text"
              value={educationOrProfession}
              onChange={(e) => setEducationOrProfession(e.target.value)}
              placeholder="e.g., B.Tech Computer Science Student, Software Engineer, Physics Teacher"
              className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#777777] mb-1">Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share what motivates you to learn and what you love building..."
              className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#777777] mb-1">
                Skills (comma-separated)
              </label>
              <input
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="Python, React, Data Structures"
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#777777] mb-1">
                Interests (comma-separated)
              </label>
              <input
                type="text"
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
                placeholder="Artificial Intelligence, UI Design, Mathematics"
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#777777] mb-1">
                Languages (comma-separated)
              </label>
              <input
                type="text"
                value={languagesText}
                onChange={(e) => setLanguagesText(e.target.value)}
                placeholder="English, Tamil, Hindi"
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#777777] mb-1">
                Learning Goals (comma-separated)
              </label>
              <input
                type="text"
                value={goalsText}
                onChange={(e) => setGoalsText(e.target.value)}
                placeholder="Master TypeScript, Build an AI project"
                className="w-full rounded-xl border border-[#E5E0E2] bg-[#FAF8F8] px-3.5 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2 rounded-xl border border-[#E5E0E2] text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}

      {/* Skills, Interests, Languages, Learning Goals Summary */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#ECE7E8] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#252525] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#681C32]" />
            <span>Skills & Interests</span>
          </h2>
          <div>
            <p className="text-xs text-[#777777] mb-1.5">Skills</p>
            <div className="flex flex-wrap gap-1.5">
              {profile.skills?.length ? (
                profile.skills.map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-1 rounded-lg bg-[#F3E8EC] text-[#681C32] text-xs font-medium"
                  >
                    {s}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#777777]">No skills added yet.</span>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs text-[#777777] mb-1.5">Interests</p>
            <div className="flex flex-wrap gap-1.5">
              {profile.interests?.length ? (
                profile.interests.map((i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] text-[#252525] text-xs font-medium"
                  >
                    {i}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#777777]">No interests added yet.</span>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#ECE7E8] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#252525] flex items-center gap-2">
            <Target className="w-4 h-4 text-[#681C32]" />
            <span>Goals & Languages</span>
          </h2>
          <div>
            <p className="text-xs text-[#777777] mb-1.5">Learning Goals</p>
            {profile.learning_goals?.length ? (
              <ul className="space-y-1 text-xs text-[#252525]">
                {profile.learning_goals.map((g) => (
                  <li key={g} className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#681C32]" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-xs text-[#777777]">No learning goals set yet.</span>
            )}
          </div>
          <div>
            <p className="text-xs text-[#777777] mb-1.5 flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" />
              <span>Languages</span>
            </p>
            <p className="text-xs text-[#252525]">
              {profile.languages?.length ? profile.languages.join(" · ") : "Not specified"}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#ECE7E8] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("posts")}
          className={`px-4 py-2 rounded-xl text-sm font-semibold ${
            activeTab === "posts" ? "bg-[#681C32] text-white" : "text-[#777777] hover:bg-white"
          }`}
        >
          Posts ({posts.length})
        </button>
        {isOwnProfile && (
          <button
            type="button"
            onClick={() => setActiveTab("bookmarks")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
              activeTab === "bookmarks"
                ? "bg-[#681C32] text-white"
                : "text-[#777777] hover:bg-white"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved for Learning ({bookmarkedPosts.length})</span>
          </button>
        )}
      </div>

      {/* Posts List */}
      <div className="space-y-4">
        {(activeTab === "posts" ? posts : bookmarkedPosts).length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#ECE7E8] p-8 text-center text-sm text-[#777777]">
            {activeTab === "posts"
              ? "No posts shared yet. Share what you know!"
              : "No saved posts yet. Bookmark inspiring posts to save them for learning."}
          </div>
        ) : (
          (activeTab === "posts" ? posts : bookmarkedPosts).map((post) => (
            <article key={post.id} className="bg-white rounded-2xl border border-[#ECE7E8] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#777777]">
                <span className="font-semibold text-[#252525]">
                  {post.author?.full_name || profile.full_name || profile.username}
                </span>
                <span>{timeAgo(post.created_at)}</span>
              </div>
              {post.content && <p className="text-sm text-[#252525] whitespace-pre-wrap">{post.content}</p>}
              {post.post_type === "image" && post.media_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={post.media_url}
                  alt={post.media_name || "Post attachment"}
                  className="rounded-2xl max-h-80 w-full object-cover border border-[#ECE7E8]"
                />
              )}
              {post.post_type === "document" && post.media_url && (
                <a
                  href={post.media_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF8F8] border border-[#ECE7E8] text-xs font-semibold text-[#681C32]"
                >
                  <FileText className="w-4 h-4" />
                  <span>{post.media_name || "View document"}</span>
                </a>
              )}
            </article>
          ))
        )}
      </div>

      {reporting && (
        <ReportModal
          targetType="user"
          targetId={profile.id}
          targetLabel={`@${profile.username}`}
          onClose={() => setReporting(false)}
        />
      )}
    </div>
  );
}
