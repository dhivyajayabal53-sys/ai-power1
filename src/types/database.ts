export type AgeGroup = "minor" | "adult";
export type UserRole = "member" | "moderator" | "admin";
export type ProfileVisibility = "public" | "connections" | "private";
export type MessagePermission = "everyone" | "connections" | "nobody";
export type PostType = "text" | "image" | "video" | "document" | "link";
export type ReactionType = "like" | "helpful" | "insightful" | "celebrate";
export type ResourceCategory =
  | "Programming"
  | "Mathematics"
  | "Science"
  | "Artificial Intelligence"
  | "Computer Science"
  | "Engineering"
  | "Languages"
  | "Career Development"
  | "Communication Skills"
  | "General Knowledge";
export type ResourceType =
  | "notes"
  | "pdf"
  | "tutorial"
  | "video"
  | "website"
  | "career"
  | "skill";

export interface Profile {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string;
  cover_url: string;
  bio: string;
  education_or_profession: string;
  skills: string[];
  interests: string[];
  languages: string[];
  learning_goals: string[];
  role: UserRole;
  age_group: AgeGroup;
  birth_year: number | null;
  profile_visibility: ProfileVisibility;
  allow_messages_from: MessagePermission;
  allow_discovery: boolean;
  is_suspended: boolean;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  author_id: string;
  community_id: string | null;
  content: string;
  post_type: PostType;
  media_url: string;
  media_name: string;
  media_mime: string;
  link_url: string;
  link_title: string;
  hashtags: string[];
  share_count: number;
  created_at: string;
  updated_at: string;
  author?: Profile;
  community?: { id: string; name: string; slug: string } | null;
}

export interface PostReaction {
  id: string;
  post_id: string;
  user_id: string;
  reaction_type: ReactionType;
  created_at: string;
}

export interface PostComment {
  id: string;
  post_id: string;
  author_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  author?: Profile;
}

export interface LearningResource {
  id: string;
  author_id: string;
  title: string;
  description: string;
  category: ResourceCategory;
  resource_type: ResourceType;
  file_url: string;
  file_name: string;
  external_url: string;
  tags: string[];
  difficulty: "beginner" | "intermediate" | "advanced";
  created_at: string;
  updated_at: string;
  author?: Profile;
}

export interface Question {
  id: string;
  author_id: string;
  title: string;
  description: string;
  subject: string;
  attachment_url: string;
  attachment_name: string;
  tags: string[];
  accepted_answer_id: string | null;
  is_resolved: boolean;
  created_at: string;
  updated_at: string;
  author?: Profile;
}

export interface Answer {
  id: string;
  question_id: string;
  author_id: string;
  parent_id: string | null;
  content: string;
  attachment_url: string;
  attachment_name: string;
  is_accepted: boolean;
  created_at: string;
  updated_at: string;
  author?: Profile;
}

export interface Community {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  cover_url: string;
  creator_id: string;
  is_private: boolean;
  created_at: string;
  updated_at: string;
}

export interface Connection {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
  updated_at: string;
  requester?: Profile;
  recipient?: Profile;
}

export interface Conversation {
  id: string;
  user_one: string;
  user_two: string;
  last_message_at: string;
  created_at: string;
  other_user?: Profile;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  attachment_url: string;
  attachment_name: string;
  attachment_type: string;
  read_at: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  type:
    | "like"
    | "comment"
    | "reply"
    | "follow"
    | "connection_request"
    | "connection_accepted"
    | "message"
    | "community"
    | "answer"
    | "accepted_answer";
  entity_type: string;
  entity_id: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
  actor?: Profile | null;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: "user" | "post" | "comment" | "question" | "answer" | "community" | "resource";
  target_id: string;
  reason: string;
  details: string;
  status: "open" | "reviewed" | "resolved" | "dismissed";
  reviewed_by: string | null;
  resolution_note: string;
  created_at: string;
  updated_at: string;
}
