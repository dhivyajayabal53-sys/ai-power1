import Link from "next/link";
import {
  BookOpen,
  Compass,
  HelpCircle,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { NivoLogo } from "@/components/NivoLogo";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

const PILLARS = [
  { letter: "N", word: "Network", desc: "Build meaningful relationships with peers, mentors, and educators." },
  { letter: "I", word: "Inspire", desc: "Share daily study notes, projects, and breakthroughs that motivate others." },
  { letter: "V", word: "Vision", desc: "Set clear learning goals and track your growth alongside ambitious learners." },
  { letter: "O", word: "Opportunity", desc: "Discover resources, solve real doubts, and open doors to your future." },
];

const FEATURES = [
  {
    icon: Sparkles,
    title: "Knowledge-First Social Feed",
    desc: "Share insights, photos, study videos, PDFs, and helpful links with encouraging reactions and focused discussions.",
  },
  {
    icon: BookOpen,
    title: "Curated Learning Hub",
    desc: "Explore subject-wise notes, tutorials, career guides, and trusted websites—and save them to your personal library.",
  },
  {
    icon: HelpCircle,
    title: "Ask & Learn Q&A",
    desc: "Post questions with screenshots or PDFs, get clear answers from peers and experts, and mark helpful solutions.",
  },
  {
    icon: Users,
    title: "Focused Communities",
    desc: "Join groups like Python Learners, AI Community, Mathematics, and Career Preparation to learn together every day.",
  },
  {
    icon: UserPlus,
    title: "Purposeful Connections",
    desc: "Follow inspiring educators and connect with learners who share your interests, skills, and goals.",
  },
  {
    icon: ShieldCheck,
    title: "Safe & Respectful Space",
    desc: "Built-in minor safety protections, privacy controls, block/report tools, and community moderation.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Create your learner profile",
    desc: "Add your skills, interests, languages, and what you want to learn next.",
  },
  {
    step: "02",
    title: "Connect & join communities",
    desc: "Follow mentors, connect with peers, and enter topic-focused study communities.",
  },
  {
    step: "03",
    title: "Share, ask, and grow daily",
    desc: "Post notes, bookmark study guides, answer questions, and celebrate progress together.",
  },
];

export default async function LandingPage() {
  let isSignedIn = false;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isSignedIn = Boolean(user);
    } catch {
      isSignedIn = false;
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F8] text-[#252525] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#ECE7E8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <NivoLogo href="/" showTagline />
          <div className="flex items-center gap-3">
            {isSignedIn ? (
              <Link
                href="/home"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] transition-colors"
              >
                <span>Open Feed</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-[#681C32] hover:bg-[#F3E8EC] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/signup"
                  className="px-5 py-2.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] transition-colors shadow-sm"
                >
                  Join NIVO
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-[#ECE7E8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F3E8EC] text-[#681C32] text-xs font-semibold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>CONNECT. LEARN. SHARE.</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#252525] leading-[1.15]">
              A social network built to help you{" "}
              <span className="text-[#681C32]">learn, connect, and grow</span> every day.
            </h1>
            <p className="text-base sm:text-lg text-[#777777] max-w-2xl leading-relaxed">
              NIVO blends the energy of modern social sharing with purposeful knowledge exchange.
              Whether you are a student, teacher, developer, or lifelong self-learner—share what
              you know and discover something new.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={isSignedIn ? "/home" : "/auth/signup"}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#681C32] text-white text-sm font-semibold hover:bg-[#531527] transition-colors shadow-sm"
              >
                <span>{isSignedIn ? "Go to Your Feed" : "Join NIVO — It's Free"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href={isSignedIn ? "/learning-hub" : "/auth/login"}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#F5F5F5] text-[#252525] text-sm font-semibold hover:bg-[#ECE7E8] transition-colors"
              >
                <span>{isSignedIn ? "Browse Learning Hub" : "Sign In"}</span>
              </Link>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-3 text-xs sm:text-sm text-[#777777]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#681C32]" />
                Free for students & educators
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#681C32]" />
                Safe minor-aware messaging
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#681C32]" />
                Works on desktop & mobile PWA
              </span>
            </div>
          </div>

          {/* Right Brand Meaning Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-[#FAF8F8] border border-[#ECE7E8] p-6 sm:p-7 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#681C32]">
                  What NIVO Stands For
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#F3E8EC] text-[#681C32] text-[11px] font-semibold">
                  Grow Together
                </span>
              </div>
              <div className="space-y-3">
                {PILLARS.map((item) => (
                  <div
                    key={item.letter}
                    className="flex items-start gap-3.5 bg-white rounded-2xl p-3.5 border border-[#ECE7E8]"
                  >
                    <div className="h-10 w-10 rounded-xl bg-[#681C32] text-white font-bold flex items-center justify-center shrink-0 font-heading">
                      {item.letter}
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-[#252525]">{item.word}</h2>
                      <p className="text-xs text-[#777777] mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#681C32]">
            Everything You Need
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#252525] mt-2">
            Designed to keep you motivated to learn
          </h2>
          <p className="text-sm sm:text-base text-[#777777] mt-2">
            No noisy distractions—just meaningful connections, practical study resources, and
            supportive learning communities.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bg-white rounded-2xl border border-[#ECE7E8] p-6 hover:border-[#D9C4CB] transition-colors"
              >
                <div className="h-11 w-11 rounded-xl bg-[#F3E8EC] text-[#681C32] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-[#252525]">{feat.title}</h3>
                <p className="text-sm text-[#777777] mt-2 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How NIVO Works */}
      <section className="bg-white border-y border-[#ECE7E8] py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#681C32]">
                How NIVO Works
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#252525] mt-1">
                Start your learning journey in minutes
              </h2>
            </div>
            <Link
              href={isSignedIn ? "/home" : "/auth/signup"}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#681C32] hover:underline"
            >
              <span>Create your free account</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {HOW_IT_WORKS.map((item) => (
              <div key={item.step} className="rounded-2xl bg-[#FAF8F8] border border-[#ECE7E8] p-6">
                <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-lg bg-[#681C32] text-white mb-4">
                  Step {item.step}
                </span>
                <h3 className="text-base font-semibold text-[#252525]">{item.title}</h3>
                <p className="text-sm text-[#777777] mt-2 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 w-full">
        <div className="rounded-3xl bg-[#681C32] text-white p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold">Ready to share what you know?</h2>
            <p className="text-sm sm:text-base text-[#F3E8EC]">
              Join students, teachers, and professionals building positive learning habits on NIVO.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={isSignedIn ? "/home" : "/auth/signup"}
              className="px-6 py-3 rounded-xl bg-white text-[#681C32] text-sm font-semibold hover:bg-[#F3E8EC] transition-colors"
            >
              {isSignedIn ? "Open NIVO" : "Join NIVO Today"}
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-white border-t border-[#ECE7E8] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#777777]">
          <div className="flex items-center gap-3">
            <NivoLogo href="/" size="sm" />
            <span>· Connect. Learn. Share.</span>
          </div>
          <div className="flex items-center gap-5 text-xs sm:text-sm">
            <Link href="/auth/login" className="hover:text-[#681C32]">
              Sign In
            </Link>
            <Link href="/auth/signup" className="hover:text-[#681C32]">
              Join NIVO
            </Link>
            <span className="inline-flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 text-[#681C32]" />
              <span>Learning Community</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5 text-[#681C32]" />
              <span>Safe Messaging</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
