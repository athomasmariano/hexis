import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cancela um aviso agendado na QStash (quando você pula ou ajusta o descanso). */
export async function POST(req: NextRequest) {
  const token = process.env.QSTASH_TOKEN;
  const body = await req.json().catch(() => null);
  const id = String(body?.messageId ?? "");
  if (!token || !/^[\w-]{6,100}$/.test(id)) return NextResponse.json({ ok: false });
  await fetch(`${process.env.QSTASH_URL || "https://qstash.upstash.io"}/v2/messages/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null);
  return NextResponse.json({ ok: true });
}
