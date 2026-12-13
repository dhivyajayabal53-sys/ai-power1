-- ============================================================================
-- NIVO: Learning-Based Social Networking Platform
-- Complete PostgreSQL Schema, Indexes, Storage, Triggers, and RLS Policies
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Private schema for internal security-definer helpers (never exposed via Data API)
CREATE SCHEMA IF NOT EXISTS private;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE NOT NULL,
  full_name text NOT NULL DEFAULT '',
  avatar_url text DEFAULT '',
  cover_url text DEFAULT '',
  bio text DEFAULT '',
  education_or_profession text DEFAULT '',
  skills text[] NOT NULL DEFAULT '{}',
  interests text[] NOT NULL DEFAULT '{}',
  languages text[] NOT NULL DEFAULT '{}',
  learning_goals text[] NOT NULL DEFAULT '{}',
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'moderator', 'admin')),
  age_group text NOT NULL DEFAULT 'adult' CHECK (age_group IN ('minor', 'adult')),
  birth_year integer CHECK (birth_year IS NULL OR (birth_year >= 1920 AND birth_year <= 2020)),
  profile_visibility text NOT NULL DEFAULT 'public' CHECK (profile_visibility IN ('public', 'connections', 'private')),
  allow_messages_from text NOT NULL DEFAULT 'connections' CHECK (allow_messages_from IN ('everyone', 'connections', 'nobody')),
  allow_discovery boolean NOT NULL DEFAULT true,
  is_suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_username_trgm ON public.profiles USING gin (username gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_profiles_full_name_trgm ON public.profiles USING gin (full_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_profiles_skills ON public.profiles USING gin (skills);
CREATE INDEX IF NOT EXISTS idx_profiles_interests ON public.profiles USING gin (interests);

-- ============================================================================
-- 2. SAFETY: BLOCKS, FOLLOWS, CONNECTIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.blocks (
  blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE INDEX IF NOT EXISTS idx_blocks_blocked_id ON public.blocks (blocked_id);

CREATE TABLE IF NOT EXISTS public.follows (
  follower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);

CREATE INDEX IF NOT EXISTS idx_follows_following_id ON public.follows (following_id);

CREATE TABLE IF NOT EXISTS public.connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (requester_id <> recipient_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_connections_unique_pair
  ON public.connections (LEAST(requester_id, recipient_id), GREATEST(requester_id, recipient_id));
CREATE INDEX IF NOT EXISTS idx_connections_recipient ON public.connections (recipient_id, status);
CREATE INDEX IF NOT EXISTS idx_connections_requester ON public.connections (requester_id, status);

-- ============================================================================
-- 3. COMMUNITIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'General Knowledge',
  cover_url text DEFAULT '',
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_private boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_communities_category ON public.communities (category);
CREATE INDEX IF NOT EXISTS idx_communities_creator ON public.communities (creator_id);

CREATE TABLE IF NOT EXISTS public.community_members (
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'moderator', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_members_user ON public.community_members (user_id);

-- ============================================================================
-- 4. SOCIAL FEED (POSTS, REACTIONS, COMMENTS, BOOKMARKS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  community_id uuid REFERENCES public.communities(id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '',
  post_type text NOT NULL DEFAULT 'text' CHECK (post_type IN ('text', 'image', 'video', 'document', 'link')),
  media_url text DEFAULT '',
  media_name text DEFAULT '',
  media_mime text DEFAULT '',
  link_url text DEFAULT '',
  link_title text DEFAULT '',
  hashtags text[] NOT NULL DEFAULT '{}',
  share_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_posts_author_created ON public.posts (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_community_created ON public.posts (community_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON public.posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_hashtags ON public.posts USING gin (hashtags);

CREATE TABLE IF NOT EXISTS public.post_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reaction_type text NOT NULL DEFAULT 'like' CHECK (reaction_type IN ('like', 'helpful', 'insightful', 'celebrate')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_post_reactions_post ON public.post_reactions (post_id);
CREATE INDEX IF NOT EXISTS idx_post_reactions_user ON public.post_reactions (user_id);

CREATE TABLE IF NOT EXISTS public.post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.post_comments(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_post_comments_post ON public.post_comments (post_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_post_comments_parent ON public.post_comments (parent_id);

CREATE TABLE IF NOT EXISTS public.bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('post', 'resource')),
  target_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON public.bookmarks (user_id, target_type, created_at DESC);

-- ============================================================================
-- 5. LEARNING HUB
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.learning_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL CHECK (category IN (
    'Programming',
    'Mathematics',
    'Science',
    'Artificial Intelligence',
    'Computer Science',
    'Engineering',
    'Languages',
    'Career Development',
    'Communication Skills',
    'General Knowledge'
  )),
  resource_type text NOT NULL CHECK (resource_type IN ('notes', 'pdf', 'tutorial', 'video', 'website', 'career', 'skill')),
  file_url text DEFAULT '',
  file_name text DEFAULT '',
  external_url text DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  difficulty text NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_learning_resources_category ON public.learning_resources (category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_resources_type ON public.learning_resources (resource_type);
CREATE INDEX IF NOT EXISTS idx_learning_resources_tags ON public.learning_resources USING gin (tags);

CREATE TABLE IF NOT EXISTS public.resource_helpful (
  resource_id uuid NOT NULL REFERENCES public.learning_resources(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (resource_id, user_id)
);

-- ============================================================================
-- 6. ASK & LEARN (Q&A)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  subject text NOT NULL,
  attachment_url text DEFAULT '',
  attachment_name text DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  accepted_answer_id uuid,
  is_resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_questions_subject ON public.questions (subject, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_questions_author ON public.questions (author_id);

CREATE TABLE IF NOT EXISTS public.answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.answers(id) ON DELETE CASCADE,
  content text NOT NULL,
  attachment_url text DEFAULT '',
  attachment_name text DEFAULT '',
  is_accepted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_answers_question ON public.answers (question_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_answers_parent ON public.answers (parent_id);

CREATE TABLE IF NOT EXISTS public.answer_helpful (
  answer_id uuid NOT NULL REFERENCES public.answers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (answer_id, user_id)
);

-- ============================================================================
-- 7. MESSAGING (1:1 REALTIME WITH MINOR SAFETY)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_one uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_two uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_one <> user_two)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_conversations_pair
  ON public.conversations (LEAST(user_one, user_two), GREATEST(user_one, user_two));
CREATE INDEX IF NOT EXISTS idx_conversations_user_one ON public.conversations (user_one, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_user_two ON public.conversations (user_two, last_message_at DESC);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '',
  attachment_url text DEFAULT '',
  attachment_name text DEFAULT '',
  attachment_type text DEFAULT '',
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages (conversation_id, created_at ASC);

-- ============================================================================
-- 8. NOTIFICATIONS & MODERATION REPORTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (type IN (
    'like',
    'comment',
    'reply',
    'follow',
    'connection_request',
    'connection_accepted',
    'message',
    'community',
    'answer',
    'accepted_answer'
  )),
  entity_type text DEFAULT '',
  entity_id uuid,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications (recipient_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('user', 'post', 'comment', 'question', 'answer', 'community', 'resource')),
  target_id uuid NOT NULL,
  reason text NOT NULL,
  details text DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved', 'dismissed')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolution_note text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports (status, created_at DESC);

-- ============================================================================
-- 9. PRIVATE SECURITY HELPER FUNCTIONS (NEVER EXPOSED IN PUBLIC SCHEMA)
-- ============================================================================
CREATE OR REPLACE FUNCTION private.is_admin(uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = uid AND role IN ('admin', 'moderator') AND is_suspended = false
  );
$$;

CREATE OR REPLACE FUNCTION private.is_blocked(user_a uuid, user_b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.blocks
    WHERE (blocker_id = user_a AND blocked_id = user_b)
       OR (blocker_id = user_b AND blocked_id = user_a)
  );
$$;

CREATE OR REPLACE FUNCTION private.are_connected(user_a uuid, user_b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.connections
    WHERE status = 'accepted'
      AND (
        (requester_id = user_a AND recipient_id = user_b)
        OR (requester_id = user_b AND recipient_id = user_a)
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.can_view_profile(viewer uuid, target uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN viewer = target THEN true
    WHEN private.is_admin(viewer) THEN true
    WHEN private.is_blocked(viewer, target) THEN false
    ELSE (
      SELECT
        p.is_suspended = false
        AND (
          p.profile_visibility = 'public'
          OR (p.profile_visibility = 'connections' AND viewer IS NOT NULL AND private.are_connected(viewer, target))
        )
        -- Extra minor safety: adults who are not connected cannot see a minor who disabled discovery
        AND NOT (
          p.age_group = 'minor'
          AND p.allow_discovery = false
          AND (viewer IS NULL OR NOT private.are_connected(viewer, target))
        )
      FROM public.profiles p
      WHERE p.id = target
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.can_message(sender uuid, recipient uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    sender IS NOT NULL
    AND recipient IS NOT NULL
    AND sender <> recipient
    AND NOT private.is_blocked(sender, recipient)
    AND EXISTS (
      SELECT 1
      FROM public.profiles s, public.profiles r
      WHERE s.id = sender
        AND r.id = recipient
        AND s.is_suspended = false
        AND r.is_suspended = false
        AND r.allow_messages_from <> 'nobody'
        AND (
          -- Minor safety: minors and adults can only DM if already accepted connections
          (s.age_group = r.age_group AND (r.allow_messages_from = 'everyone' OR private.are_connected(sender, recipient)))
          OR (s.age_group <> r.age_group AND private.are_connected(sender, recipient))
        )
    );
$$;

CREATE OR REPLACE FUNCTION private.is_community_member(cid uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.community_members
    WHERE community_id = cid AND user_id = uid
  );
$$;

CREATE OR REPLACE FUNCTION private.is_community_admin(cid uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.community_members
    WHERE community_id = cid AND user_id = uid AND role IN ('admin', 'moderator')
  );
$$;

-- ============================================================================
-- 10. TRIGGERS (PROFILE SYNC, ROLE PROTECTION, NOTIFICATIONS, TIMESTAMPS)
-- ============================================================================

-- Automatically create profile on auth.users signup
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_username text;
  final_username text;
  raw_age text;
  raw_name text;
BEGIN
  raw_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1));
  base_username := regexp_replace(lower(COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'username'), ''), split_part(NEW.email, '@', 1))), '[^a-z0-9_]', '', 'g');
  IF length(base_username) < 3 THEN
    base_username := 'learner';
  END IF;
  final_username := left(base_username, 20) || '_' || substr(replace(NEW.id::text, '-', ''), 1, 4);

  -- Check if explicit unique username is unused
  IF NULLIF(TRIM(NEW.raw_user_meta_data ->> 'username'), '') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE username = lower(regexp_replace(NEW.raw_user_meta_data ->> 'username', '[^a-zA-Z0-9_]', '', 'g'))) THEN
      final_username := lower(regexp_replace(NEW.raw_user_meta_data ->> 'username', '[^a-zA-Z0-9_]', '', 'g'));
    END IF;
  END IF;

  raw_age := CASE WHEN (NEW.raw_user_meta_data ->> 'age_group') = 'minor' THEN 'minor' ELSE 'adult' END;

  INSERT INTO public.profiles (
    id,
    username,
    full_name,
    age_group,
    allow_messages_from,
    allow_discovery
  )
  VALUES (
    NEW.id,
    final_username,
    raw_name,
    raw_age,
    CASE WHEN raw_age = 'minor' THEN 'connections' ELSE 'connections' END,
    CASE WHEN raw_age = 'minor' THEN false ELSE true END
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- Prevent privilege escalation on profiles (users cannot self-promote role or unsuspend)
CREATE OR REPLACE FUNCTION private.protect_profile_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  IF auth.uid() IS NOT NULL AND NOT private.is_admin(auth.uid()) THEN
    NEW.role := OLD.role;
    NEW.is_suspended := OLD.is_suspended;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_fields ON public.profiles;
CREATE TRIGGER protect_profile_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.protect_profile_privileged_fields();

-- Auto-add creator as community admin
CREATE OR REPLACE FUNCTION private.handle_new_community()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.community_members (community_id, user_id, role)
  VALUES (NEW.id, NEW.creator_id, 'admin')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_community_created ON public.communities;
CREATE TRIGGER on_community_created
  AFTER INSERT ON public.communities
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_community();

-- Notification triggers
CREATE OR REPLACE FUNCTION private.notify_on_reaction()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post_owner uuid;
  actor_name text;
BEGIN
  SELECT author_id INTO post_owner FROM public.posts WHERE id = NEW.post_id;
  IF post_owner IS NOT NULL AND post_owner <> NEW.user_id THEN
    SELECT COALESCE(NULLIF(full_name, ''), username) INTO actor_name FROM public.profiles WHERE id = NEW.user_id;
    INSERT INTO public.notifications (recipient_id, actor_id, type, entity_type, entity_id, message)
    VALUES (post_owner, NEW.user_id, 'like', 'post', NEW.post_id, actor_name || ' reacted to your post.');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_reaction ON public.post_reactions;
CREATE TRIGGER trg_notify_reaction
  AFTER INSERT ON public.post_reactions
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_reaction();

CREATE OR REPLACE FUNCTION private.notify_on_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post_owner uuid;
  parent_owner uuid;
  actor_name text;
BEGIN
  SELECT COALESCE(NULLIF(full_name, ''), username) INTO actor_name FROM public.profiles WHERE id = NEW.author_id;
  IF NEW.parent_id IS NOT NULL THEN
    SELECT author_id INTO parent_owner FROM public.post_comments WHERE id = NEW.parent_id;
    IF parent_owner IS NOT NULL AND parent_owner <> NEW.author_id THEN
      INSERT INTO public.notifications (recipient_id, actor_id, type, entity_type, entity_id, message)
      VALUES (parent_owner, NEW.author_id, 'reply', 'post', NEW.post_id, actor_name || ' replied to your comment.');
    END IF;
  END IF;

  SELECT author_id INTO post_owner FROM public.posts WHERE id = NEW.post_id;
  IF post_owner IS NOT NULL AND post_owner <> NEW.author_id AND (parent_owner IS NULL OR parent_owner <> post_owner) THEN
    INSERT INTO public.notifications (recipient_id, actor_id, type, entity_type, entity_id, message)
    VALUES (post_owner, NEW.author_id, 'comment', 'post', NEW.post_id, actor_name || ' commented on your post.');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_comment ON public.post_comments;
CREATE TRIGGER trg_notify_comment
  AFTER INSERT ON public.post_comments
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_comment();

CREATE OR REPLACE FUNCTION private.notify_on_follow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_name text;
BEGIN
  SELECT COALESCE(NULLIF(full_name, ''), username) INTO actor_name FROM public.profiles WHERE id = NEW.follower_id;
  INSERT INTO public.notifications (recipient_id, actor_id, type, entity_type, entity_id, message)
  VALUES (NEW.following_id, NEW.follower_id, 'follow', 'profile', NEW.follower_id, actor_name || ' started following you.');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_follow ON public.follows;
CREATE TRIGGER trg_notify_follow
  AFTER INSERT ON public.follows
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_follow();

CREATE OR REPLACE FUNCTION private.notify_on_connection()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_name text;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    SELECT COALESCE(NULLIF(full_name, ''), username) INTO actor_name FROM public.profiles WHERE id = NEW.requester_id;
    INSERT INTO public.notifications (recipient_id, actor_id, type, entity_type, entity_id, message)
    VALUES (NEW.recipient_id, NEW.requester_id, 'connection_request', 'connection', NEW.id, actor_name || ' sent you a connection request.');
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status = 'accepted' THEN
    SELECT COALESCE(NULLIF(full_name, ''), username) INTO actor_name FROM public.profiles WHERE id = NEW.recipient_id;
    INSERT INTO public.notifications (recipient_id, actor_id, type, entity_type, entity_id, message)
    VALUES (NEW.requester_id, NEW.recipient_id, 'connection_accepted', 'connection', NEW.id, actor_name || ' accepted your connection request!');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_connection ON public.connections;
CREATE TRIGGER trg_notify_connection
  AFTER INSERT OR UPDATE ON public.connections
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_connection();

CREATE OR REPLACE FUNCTION private.notify_on_answer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  q_owner uuid;
  actor_name text;
BEGIN
  SELECT author_id INTO q_owner FROM public.questions WHERE id = NEW.question_id;
  SELECT COALESCE(NULLIF(full_name, ''), username) INTO actor_name FROM public.profiles WHERE id = NEW.author_id;
  IF q_owner IS NOT NULL AND q_owner <> NEW.author_id THEN
    INSERT INTO public.notifications (recipient_id, actor_id, type, entity_type, entity_id, message)
    VALUES (q_owner, NEW.author_id, 'answer', 'question', NEW.question_id, actor_name || ' answered your question.');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_answer ON public.answers;
CREATE TRIGGER trg_notify_answer
  AFTER INSERT ON public.answers
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_answer();

CREATE OR REPLACE FUNCTION private.notify_on_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  other_user uuid;
  actor_name text;
BEGIN
  UPDATE public.conversations SET last_message_at = now() WHERE id = NEW.conversation_id;
  SELECT CASE WHEN user_one = NEW.sender_id THEN user_two ELSE user_one END
    INTO other_user
  FROM public.conversations
  WHERE id = NEW.conversation_id;

  IF other_user IS NOT NULL THEN
    SELECT COALESCE(NULLIF(full_name, ''), username) INTO actor_name FROM public.profiles WHERE id = NEW.sender_id;
    INSERT INTO public.notifications (recipient_id, actor_id, type, entity_type, entity_id, message)
    VALUES (other_user, NEW.sender_id, 'message', 'conversation', NEW.conversation_id, 'New message from ' || actor_name);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_message ON public.messages;
CREATE TRIGGER trg_notify_message
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_message();

-- ============================================================================
-- 11. ENABLE ROW LEVEL SECURITY ON EVERY TABLE
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_helpful ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer_helpful ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 12. RLS POLICIES
-- ============================================================================

-- PROFILES
CREATE POLICY "profiles_select_visible" ON public.profiles
  FOR SELECT TO anon, authenticated
  USING (private.can_view_profile((select auth.uid()), id));

CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id OR private.is_admin((select auth.uid())))
  WITH CHECK ((select auth.uid()) = id OR private.is_admin((select auth.uid())));

-- BLOCKS
CREATE POLICY "blocks_select_own" ON public.blocks
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = blocker_id);

CREATE POLICY "blocks_insert_own" ON public.blocks
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = blocker_id);

CREATE POLICY "blocks_delete_own" ON public.blocks
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = blocker_id);

-- FOLLOWS
CREATE POLICY "follows_select_authenticated" ON public.follows
  FOR SELECT TO authenticated
  USING (NOT private.is_blocked((select auth.uid()), follower_id) AND NOT private.is_blocked((select auth.uid()), following_id));

CREATE POLICY "follows_insert_own" ON public.follows
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = follower_id AND NOT private.is_blocked((select auth.uid()), following_id));

CREATE POLICY "follows_delete_own" ON public.follows
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = follower_id);

-- CONNECTIONS
CREATE POLICY "connections_select_involved" ON public.connections
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = requester_id OR (select auth.uid()) = recipient_id OR status = 'accepted');

CREATE POLICY "connections_insert_requester" ON public.connections
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = requester_id AND NOT private.is_blocked((select auth.uid()), recipient_id));

CREATE POLICY "connections_update_recipient_or_requester" ON public.connections
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = recipient_id OR (select auth.uid()) = requester_id)
  WITH CHECK ((select auth.uid()) = recipient_id OR (select auth.uid()) = requester_id);

CREATE POLICY "connections_delete_involved" ON public.connections
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = requester_id OR (select auth.uid()) = recipient_id);

-- COMMUNITIES
CREATE POLICY "communities_select_public_or_member" ON public.communities
  FOR SELECT TO authenticated
  USING (NOT is_private OR private.is_community_member(id, (select auth.uid())) OR private.is_admin((select auth.uid())));

CREATE POLICY "communities_insert_authenticated" ON public.communities
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = creator_id);

CREATE POLICY "communities_update_admin" ON public.communities
  FOR UPDATE TO authenticated
  USING (private.is_community_admin(id, (select auth.uid())) OR private.is_admin((select auth.uid())))
  WITH CHECK (private.is_community_admin(id, (select auth.uid())) OR private.is_admin((select auth.uid())));

CREATE POLICY "communities_delete_admin" ON public.communities
  FOR DELETE TO authenticated
  USING (creator_id = (select auth.uid()) OR private.is_admin((select auth.uid())));

-- COMMUNITY MEMBERS
CREATE POLICY "community_members_select" ON public.community_members
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "community_members_insert_self_or_admin" ON public.community_members
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id OR private.is_community_admin(community_id, (select auth.uid())));

CREATE POLICY "community_members_update_admin" ON public.community_members
  FOR UPDATE TO authenticated
  USING (private.is_community_admin(community_id, (select auth.uid())))
  WITH CHECK (private.is_community_admin(community_id, (select auth.uid())));

CREATE POLICY "community_members_delete_self_or_admin" ON public.community_members
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id OR private.is_community_admin(community_id, (select auth.uid())));

-- POSTS
CREATE POLICY "posts_select_visible" ON public.posts
  FOR SELECT TO authenticated
  USING (
    NOT private.is_blocked((select auth.uid()), author_id)
    AND (
      community_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.communities c
        WHERE c.id = community_id
          AND (NOT c.is_private OR private.is_community_member(c.id, (select auth.uid())))
      )
    )
  );

CREATE POLICY "posts_insert_own" ON public.posts
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = author_id
    AND (community_id IS NULL OR private.is_community_member(community_id, (select auth.uid())))
  );

CREATE POLICY "posts_update_own_or_admin" ON public.posts
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())))
  WITH CHECK ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())));

CREATE POLICY "posts_delete_own_or_admin" ON public.posts
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())));

-- POST REACTIONS
CREATE POLICY "post_reactions_select" ON public.post_reactions
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "post_reactions_insert_own" ON public.post_reactions
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "post_reactions_update_own" ON public.post_reactions
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "post_reactions_delete_own" ON public.post_reactions
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- POST COMMENTS
CREATE POLICY "post_comments_select" ON public.post_comments
  FOR SELECT TO authenticated
  USING (NOT private.is_blocked((select auth.uid()), author_id));

CREATE POLICY "post_comments_insert_own" ON public.post_comments
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = author_id);

CREATE POLICY "post_comments_update_own" ON public.post_comments
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = author_id)
  WITH CHECK ((select auth.uid()) = author_id);

CREATE POLICY "post_comments_delete_own_or_admin" ON public.post_comments
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())));

-- BOOKMARKS
CREATE POLICY "bookmarks_select_own" ON public.bookmarks
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "bookmarks_insert_own" ON public.bookmarks
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "bookmarks_delete_own" ON public.bookmarks
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- LEARNING RESOURCES
CREATE POLICY "learning_resources_select" ON public.learning_resources
  FOR SELECT TO authenticated
  USING (NOT private.is_blocked((select auth.uid()), author_id));

CREATE POLICY "learning_resources_insert_own" ON public.learning_resources
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = author_id);

CREATE POLICY "learning_resources_update_own_or_admin" ON public.learning_resources
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())))
  WITH CHECK ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())));

CREATE POLICY "learning_resources_delete_own_or_admin" ON public.learning_resources
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())));

CREATE POLICY "resource_helpful_select" ON public.resource_helpful FOR SELECT TO authenticated USING (true);
CREATE POLICY "resource_helpful_insert_own" ON public.resource_helpful FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "resource_helpful_delete_own" ON public.resource_helpful FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- QUESTIONS & ANSWERS
CREATE POLICY "questions_select" ON public.questions
  FOR SELECT TO authenticated
  USING (NOT private.is_blocked((select auth.uid()), author_id));

CREATE POLICY "questions_insert_own" ON public.questions
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = author_id);

CREATE POLICY "questions_update_own_or_admin" ON public.questions
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())))
  WITH CHECK ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())));

CREATE POLICY "questions_delete_own_or_admin" ON public.questions
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())));

CREATE POLICY "answers_select" ON public.answers
  FOR SELECT TO authenticated
  USING (NOT private.is_blocked((select auth.uid()), author_id));

CREATE POLICY "answers_insert_own" ON public.answers
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = author_id);

CREATE POLICY "answers_update_own_or_question_owner" ON public.answers
  FOR UPDATE TO authenticated
  USING (
    (select auth.uid()) = author_id
    OR EXISTS (SELECT 1 FROM public.questions q WHERE q.id = question_id AND q.author_id = (select auth.uid()))
    OR private.is_admin((select auth.uid()))
  )
  WITH CHECK (
    (select auth.uid()) = author_id
    OR EXISTS (SELECT 1 FROM public.questions q WHERE q.id = question_id AND q.author_id = (select auth.uid()))
    OR private.is_admin((select auth.uid()))
  );

CREATE POLICY "answers_delete_own_or_admin" ON public.answers
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = author_id OR private.is_admin((select auth.uid())));

CREATE POLICY "answer_helpful_select" ON public.answer_helpful FOR SELECT TO authenticated USING (true);
CREATE POLICY "answer_helpful_insert_own" ON public.answer_helpful FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "answer_helpful_delete_own" ON public.answer_helpful FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- CONVERSATIONS & MESSAGES (STRICT PRIVACY & MINOR SAFETY)
CREATE POLICY "conversations_select_participant" ON public.conversations
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_one OR (select auth.uid()) = user_two);

CREATE POLICY "conversations_insert_allowed" ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (
    ((select auth.uid()) = user_one AND private.can_message(user_one, user_two))
    OR ((select auth.uid()) = user_two AND private.can_message(user_two, user_one))
  );

CREATE POLICY "messages_select_participant" ON public.messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND ((select auth.uid()) = c.user_one OR (select auth.uid()) = c.user_two)
    )
  );

CREATE POLICY "messages_insert_allowed" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = sender_id
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND (
          (c.user_one = (select auth.uid()) AND private.can_message(c.user_one, c.user_two))
          OR (c.user_two = (select auth.uid()) AND private.can_message(c.user_two, c.user_one))
        )
    )
  );

CREATE POLICY "messages_update_read_receipt" ON public.messages
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND ((select auth.uid()) = c.user_one OR (select auth.uid()) = c.user_two)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND ((select auth.uid()) = c.user_one OR (select auth.uid()) = c.user_two)
    )
  );

-- NOTIFICATIONS
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = recipient_id);

CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = recipient_id)
  WITH CHECK ((select auth.uid()) = recipient_id);

CREATE POLICY "notifications_delete_own" ON public.notifications
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = recipient_id);

-- REPORTS (ADMIN MODERATION)
CREATE POLICY "reports_select_own_or_admin" ON public.reports
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = reporter_id OR private.is_admin((select auth.uid())));

CREATE POLICY "reports_insert_own" ON public.reports
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = reporter_id);

CREATE POLICY "reports_update_admin" ON public.reports
  FOR UPDATE TO authenticated
  USING (private.is_admin((select auth.uid())))
  WITH CHECK (private.is_admin((select auth.uid())));

-- ============================================================================
-- 13. STORAGE BUCKETS & POLICIES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('avatars', 'avatars', true),
  ('covers', 'covers', true),
  ('post-media', 'post-media', true),
  ('learning-files', 'learning-files', true),
  ('attachments', 'attachments', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "storage_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('avatars', 'covers', 'post-media', 'learning-files', 'attachments'));

CREATE POLICY "storage_auth_upload_own_folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('avatars', 'covers', 'post-media', 'learning-files', 'attachments')
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

CREATE POLICY "storage_auth_update_own_folder" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('avatars', 'covers', 'post-media', 'learning-files', 'attachments')
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  )
  WITH CHECK (
    bucket_id IN ('avatars', 'covers', 'post-media', 'learning-files', 'attachments')
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

CREATE POLICY "storage_auth_delete_own_folder" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('avatars', 'covers', 'post-media', 'learning-files', 'attachments')
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ============================================================================
-- 14. REALTIME PUBLICATION
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
