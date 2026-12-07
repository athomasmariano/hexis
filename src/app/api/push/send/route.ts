import { NextResponse, type NextRequest } from "next/server";
import { Receiver } from "@upstash/qstash";
import { pushConfigured, sendPush, validSubscription } from "@/lib/server/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Chamado pela QStash quando o descanso acaba. Só aceita requisições assinadas pela Upstash. */
export async function POST(req: NextRequest) {
  if (!pushConfigured()) return NextResponse.json({ error: "not configured" }, { status: 501 });
  const raw = await req.text();
  const current = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const next = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (!current || !next) return NextResponse.json({ error: "signing keys missing" }, { status: 500 });
  const ok = await new Receiver({ currentSigningKey: current, nextSigningKey: next })
    .verify({ signature: req.headers.get("upstash-signature") ?? "", body: raw })
    .catch(() => false);
  if (!ok) return NextResponse.json({ error: "invalid signature" }, { status: 401 });

  const { subscription, payload } = JSON.parse(raw);
  if (!validSubscription(subscription)) return NextResponse.json({ error: "bad subscription" }, { status: 400 });
  try {
    await sendPush(subscription, payload);
  } catch (e) {
    // 404/410 = inscrição expirada; não adianta tentar de novo
    return NextResponse.json({ error: "push failed", status: (e as { statusCode?: number }).statusCode }, { status: 200 });
  }
  return NextResponse.json({ ok: true });
}
