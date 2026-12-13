"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Home,
  Compass,
  BookOpen,
  HelpCircle,
  Users,
  UserPlus,
  MessageCircle,
  Bell,
  User,
  Settings,
  Shield,
  LogOut,
  Menu,
  X,
  Sparkles,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { NivoLogo } from "@/components/NivoLogo";
import { Avatar } from "@/components/Avatar";
import type { Profile } from "@/types/database";

const NAV_ITEMS = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/learning-hub", label: "Learning Hub", icon: BookOpen },
  { href: "/ask-learn", label: "Ask & Learn", icon: HelpCircle },
  { href: "/communities", label: "Communities", icon: Users },
  { href: "/connections", label: "Connections", icon: UserPlus },
  { href: "/messages", label: "Messages", icon: MessageCircle },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

const MOBILE_BOTTOM_ITEMS = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/learning-hub", label: "Learn", icon: BookOpen },
  { href: "/ask-learn", label: "Ask", icon: HelpCircle },
  { href: "/profile", label: "Profile", icon: User },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let mounted = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function loadUserAndCounts() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !mounted) return;

      const [{ data: prof }, { count }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).single(),
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("recipient_id", user.id)
          .eq("is_read", false),
      ]);

      if (!mounted) return;
      if (prof) setProfile(prof as Profile);
      setUnreadNotifications(count || 0);

      channel = supabase
        .channel(`notifications-badge-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "notifications",
            filter: `recipient_id=eq.${user.id}`,
          },
          async () => {
            const { count: nextCount } = await supabase
              .from("notifications")
              .select("id", { count: "exact", head: true })
              .eq("recipient_id", user.id)
              .eq("is_read", false);
            if (mounted) setUnreadNotifications(nextCount || 0);
          }
        )
        .subscribe();
    }

    loadUserAndCounts();

    return () => {
      mounted = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [pathname]);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const isAdminOrMod = profile?.role === "admin" || profile?.role === "moderator";

  return (
    <div className="min-h-screen bg-[#FAF8F8] text-[#252525] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#ECE7E8] px-4 py-5 justify-between z-30">
        <div className="space-y-6 overflow-y-auto pr-1">
          <div className="px-2">
            <NivoLogo href="/home" showTagline />
          </div>

          <nav aria-label="Primary navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/home" && pathname.startsWith(`${item.href}/`));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#F3E8EC] text-[#681C32]"
                      : "text-[#252525] hover:bg-[#F5F5F5]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`w-[18px] h-[18px] ${active ? "text-[#681C32]" : "text-[#777777]"}`} />
                    <span>{item.label}</span>
                  </span>
                  {item.href === "/notifications" && unreadNotifications > 0 && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[#681C32] text-white">
                      {unreadNotifications > 99 ? "99+" : unreadNotifications}
                    </span>
                  )}
                </Link>
              );
            })}

            {isAdminOrMod && (
              <Link
                href="/admin"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  pathname.startsWith("/admin")
                    ? "bg-[#F3E8EC] text-[#681C32]"
                    : "text-[#252525] hover:bg-[#F5F5F5]"
                }`}
              >
                <Shield className="w-[18px] h-[18px] text-[#681C32]" />
                <span>Admin & Safety</span>
              </Link>
            )}
          </nav>

          <div className="rounded-2xl bg-[#F3E8EC]/70 border border-[#EBD8DF] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#681C32]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Keep Learning</span>
            </div>
            <p className="text-xs text-[#555555] mt-1 leading-relaxed">
              Share what you learned today or help someone solve a doubt. Grow together!
            </p>
          </div>
        </div>

        {/* User Footer */}
        <div className="pt-4 border-t border-[#ECE7E8] space-y-2">
          {profile && (
            <Link
              href="/profile"
              className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#F5F5F5] transition-colors"
            >
              <Avatar src={profile.avatar_url} name={profile.full_name || profile.username} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate text-[#252525]">
                  {profile.full_name || profile.username}
                </p>
                <p className="text-xs text-[#777777] truncate">@{profile.username}</p>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#777777] hover:text-[#681C32] hover:bg-[#F5F5F5] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#ECE7E8] px-4 h-14 flex items-center justify-between">
        <NivoLogo href="/home" size="sm" />
        <div className="flex items-center gap-1">
          <Link
            href="/messages"
            aria-label="Messages"
            className="p-2 rounded-xl text-[#252525] hover:bg-[#F5F5F5]"
          >
            <MessageCircle className="w-5 h-5" />
          </Link>
          <Link
            href="/notifications"
            aria-label="Notifications"
            className="relative p-2 rounded-xl text-[#252525] hover:bg-[#F5F5F5]"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifications > 0 && (
              <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-[#681C32]" />
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Open navigation menu"
            className="p-2 rounded-xl text-[#252525] hover:bg-[#F5F5F5]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-14 z-40 bg-black/30" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="bg-white border-b border-[#ECE7E8] p-4 space-y-1 shadow-lg max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium ${
                    active ? "bg-[#F3E8EC] text-[#681C32]" : "text-[#252525] hover:bg-[#F5F5F5]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.href === "/notifications" && unreadNotifications > 0 && (
                    <span className="px-2 py-0.5 text-xs rounded-full bg-[#681C32] text-white">
                      {unreadNotifications}
                    </span>
                  )}
                </Link>
              );
            })}
            {isAdminOrMod && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#681C32] hover:bg-[#F3E8EC]"
              >
                <Shield className="w-4 h-4" />
                <span>Admin & Safety</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#777777] hover:bg-[#F5F5F5]"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-8 min-w-0">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#ECE7E8] flex items-center justify-around h-16 px-1"
      >
        {MOBILE_BOTTOM_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium ${
                active ? "text-[#681C32]" : "text-[#777777]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
