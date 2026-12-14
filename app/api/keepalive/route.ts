import { supabase } from "@/lib/supabase";

// Supabase 무료 플랜의 비활성 자동 정지를 막기 위한 조회 (vercel.json의 Cron이 하루 1회 호출)
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET() {
  const results = await Promise.all(
    ["members", "equipment", "absences"].map((table) =>
      supabase.from(table).select("id").limit(1)
    )
  );
  const ok = results.every((r) => !r.error);
  return Response.json({ ok }, { status: ok ? 200 : 500 });
}
