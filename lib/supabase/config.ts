export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (
    !url ||
    !anonKey ||
    url.startsWith("your_") ||
    anonKey.startsWith("your_")
  ) {
    return null;
  }

  return { url, anonKey };
}
