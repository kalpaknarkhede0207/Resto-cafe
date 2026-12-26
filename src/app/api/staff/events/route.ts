import { NextResponse } from "next/server";
import { getStaffSession } from "@/lib/staff-auth";
import { liveBus, type LiveEventPayload } from "@/lib/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      send(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

      const unsub = liveBus.subscribe((payload: LiveEventPayload) => {
        if (
          payload.type === "waiter:created" ||
          payload.type === "waiter:updated" ||
          payload.type === "order:created" ||
          payload.type === "order:updated" ||
          payload.type === "order:delivered" ||
          payload.type === "queue:updated" ||
          payload.type === "table:updated"
        ) {
          send(`data: ${JSON.stringify(payload)}\n\n`);
        }
      }, session.restaurantId);

      const hb = setInterval(() => send(`: ping\n\n`), 20000);
      cleanup = () => {
        clearInterval(hb);
        unsub();
        request.signal.removeEventListener("abort", cleanup);
        try {
          controller.close();
        } catch {}
      };
      request.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
