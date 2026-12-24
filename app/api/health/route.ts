import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Configured only means the variables exist; reachable means the project actually answers. */
async function isSupabaseReachable(url?: string, key?: string) {
  if (!url || !key) return false;
  try {
    const response = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key }, cache: "no-store", signal: AbortSignal.timeout(5_000) });
    return response.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const supabaseReachable = await isSupabaseReachable(url, key);
  return NextResponse.json(
    { ok: supabaseReachable, service: "sugam-homeo", supabaseConfigured: Boolean(url && key), supabaseReachable, sarvamConfigured: Boolean(process.env.SARVAM_API_KEY) },
    { status: supabaseReachable ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
