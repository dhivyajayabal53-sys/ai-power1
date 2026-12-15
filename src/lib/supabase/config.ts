export function getSupabaseConfig(): {
  url: string;
  key: string;
  configured: boolean;
} {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    ""
  ).trim();

  const configured = Boolean(
    url &&
      key &&
      (url.startsWith("https://") || url.startsWith("http://")) &&
      !url.includes("your-project-ref") &&
      !url.includes("placeholder") &&
      !key.includes("your-supabase") &&
      !key.includes("placeholder")
  );

  return {
    url: url || "https://placeholder.supabase.co",
    key: key || "placeholder-anon-key",
    configured,
  };
}
