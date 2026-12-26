import { prisma } from "@/lib/prisma";
import { liveBus, type LiveEventPayload } from "@/lib/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const order = await prisma.order.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!order) {
    return new Response("Order not found", { status: 404 });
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

      send(`data: ${JSON.stringify({ type: "init", status: order.status })}\n\n`);

      const unsub = liveBus.subscribe((payload: LiveEventPayload) => {
        if (
          payload.type === "order:updated" ||
          payload.type === "order:delivered" ||
          payload.type === "queue:updated" ||
          payload.type === "offer:updated" ||
          payload.type === "settings:updated"
        ) {
          send(`data: ${JSON.stringify(payload)}\n\n`);
        }
      });

      const hb = setInterval(() => send(`: ping\n\n`), 20000);
      cleanup = () => {
        clearInterval(hb);
        unsub();
        request.signal.removeEventListener("abort", cleanup);
        try {
          controller.close();
        } catch {
          // ignore
        }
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
