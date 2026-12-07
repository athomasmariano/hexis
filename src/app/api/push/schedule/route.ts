import { after, NextResponse, type NextRequest } from "next/server";
import { pushConfigured, sendPush, validSubscription, type RestPayload } from "@/lib/server/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// usado só no modo sem QStash: a função fica viva esperando o descanso acabar
export const maxDuration = 300;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Agenda o aviso de fim de descanso.
 * - Com QSTASH_TOKEN: a Upstash chama /api/push/send na hora certa (recomendado, aguenta qualquer tempo).
 * - Sem QStash: a própria função espera e envia (limite de ~4 min e meio de descanso).
 */
export async function POST(req: NextRequest) {
  if (!pushConfigured()) return NextResponse.json({ error: "Notificações não configuradas no servidor." }, { status: 501 });
  const body = await req.json().catch(() => null);
  const delaySec = Math.round(Number(body?.delaySec));
  if (!validSubscription(body?.subscription) || !Number.isFinite(delaySec) || delaySec < 0 || delaySec > 900) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const payload: RestPayload = {
    id: String(body.id ?? "").slice(0, 64),
    title: String(body.title ?? "Descanso acabou").slice(0, 80),
    body: String(body.body ?? "Bora pra próxima série.").slice(0, 160),
    url: "/treino/",
  };

  const token = process.env.QSTASH_TOKEN;
  if (token) {
    const target = `${process.env.APP_URL || req.nextUrl.origin}/api/push/send/`;
    const res = await fetch(`${process.env.QSTASH_URL || "https://qstash.upstash.io"}/v2/publish/${target}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Upstash-Delay": `${delaySec}s`,
        "Upstash-Retries": "0",
      },
      body: JSON.stringify({ subscription: body.subscription, payload }),
    });
    if (!res.ok) return NextResponse.json({ error: "Falha ao agendar no QStash." }, { status: 502 });
    const { messageId } = await res.json();
    return NextResponse.json({ mode: "qstash", messageId });
  }

  if (delaySec > 280) return NextResponse.json({ error: "Sem QStash o aviso só funciona pra descansos de até 4min40." }, { status: 422 });
  after(async () => {
    await sleep(delaySec * 1000);
    await sendPush(body.subscription, payload).catch((e) => console.error("push", e?.statusCode ?? e));
  });
  return NextResponse.json({ mode: "inline" });
}
