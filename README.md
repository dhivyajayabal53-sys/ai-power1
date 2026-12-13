# NIVO — Connect. Learn. Share.

NIVO is a learning-based social networking platform inspired by Instagram and LinkedIn.

- **N** – Network
- **I** – Inspire
- **V** – Vision
- **O** – Opportunity

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend & Database:** Supabase (PostgreSQL, Row Level Security, Triggers, Supabase Auth, Supabase Storage, Supabase Realtime)
- **PWA:** Web App Manifest (`public/manifest.webmanifest`), Service Worker (`public/sw.js`), SVG app icons
- **Deployment:** GitHub & Vercel

## Features

- **Landing Page (`/`):** Hero, NIVO pillars, feature highlights, how NIVO works, and auth CTAs.
- **Authentication (`/auth/*`):** Sign up (with age-group minor-safety selection), login, logout, forgot/reset password, email verification callback, and protected route middleware.
- **User Profiles (`/profile`, `/profile/[username]`):** Avatar & cover uploads, bio, education/profession, skills, interests, languages, learning goals, posts, saved bookmarks, follow/connect/message, block & report.
- **Social Feed (`/home`):** Text, photo, video, PDF/document, and link posts, captions, hashtags, positive emojis, edit/delete, reactions, nested comments/replies, share counts, and Save for Learning bookmarks.
- **Learning Hub (`/learning-hub`):** Study notes, PDFs, tutorials, videos, career/skill guides across 10 learning categories with search, filters, Helpful! votes, and bookmarks.
- **Ask & Learn (`/ask-learn`):** Subject-tagged Q&A with file attachments, answers, nested replies, Helpful! votes, and accepted answer resolution.
- **Communities (`/communities`, `/communities/[slug]`):** Create/join/leave topic communities, community posts, and moderator management.
- **Connections (`/connections`):** Shared-interest discovery, connection requests (send/accept/reject/cancel), and follow/unfollow.
- **Messaging (`/messages`):** Real-time 1:1 chat, emoji support, image/PDF attachments, read receipts, and minor-safety restrictions.
- **Notifications (`/notifications`):** Database-triggered real-time notifications for likes, comments, replies, follows, connections, messages, and Q&A answers.
- **Explore & Search (`/explore`):** Unified search across people, skills, subjects, posts, resources, questions, and communities.
- **Admin & Safety (`/admin`, `/settings`):** Visibility/messaging privacy controls, block/unblock, content/account reporting, and moderation dashboard.

## Environment Variables

Copy `.env.example` to `.env.local` and set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Never expose `SUPABASE_SERVICE_ROLE_KEY` in client code.

## Database Setup (Supabase)

1. Create a Supabase project.
2. Run [`supabase/migrations/0001_nivo_schema.sql`](supabase/migrations/0001_nivo_schema.sql) in the Supabase SQL Editor (or via `supabase db push` / Supabase MCP).
3. In Supabase Auth → URL Configuration, add your local (`http://localhost:3000/auth/callback`) and production (`https://your-domain.vercel.app/auth/callback`) redirect URLs.

## Local Development

```bash
npm install
npm run dev
```

## Production Build & Verification

```bash
npm run typecheck
npm run lint
npm run build
npm run start
```
