import type { Prisma } from "@prisma/client";

export type CounterScope = "ORDER_NUMBER" | "KOT_NUMBER" | "QUEUE_TOKEN";

/**
 * Allocates the next monotonic sequence number atomically inside a Prisma transaction.
 * PostgreSQL takes a row-level lock on INSERT ... ON CONFLICT DO UPDATE, preventing
 * duplicate order numbers, KOT numbers, or daily queue tokens under concurrent requests.
 */
export async function nextCounterValue(
  tx: Prisma.TransactionClient,
  params: {
    restaurantId?: string;
    scope: CounterScope;
    dateKey: string;
    seedFloor?: number;
  }
): Promise<number> {
  const restaurantId = params.restaurantId ?? "default";
  const counterId = `${restaurantId}:${params.scope}:${params.dateKey}`;

  // Ensure the row exists, seeded above any pre-existing historical rows once.
  const existing = await tx.dailyCounter.findUnique({ where: { id: counterId } });
  if (!existing) {
    let initialBase = params.seedFloor ?? 0;

    if (params.scope === "ORDER_NUMBER") {
      const last = await tx.order.findFirst({
        where: { restaurantId },
        orderBy: { orderNumber: "desc" },
        select: { orderNumber: true },
      });
      initialBase = Math.max(initialBase, last?.orderNumber ?? 0);
    } else if (params.scope === "KOT_NUMBER") {
      const last = await tx.order.findFirst({
        where: { restaurantId },
        orderBy: { kotNumber: "desc" },
        select: { kotNumber: true },
      });
      initialBase = Math.max(initialBase, last?.kotNumber ?? 0);
    } else if (params.scope === "QUEUE_TOKEN") {
      const last = await tx.order.findFirst({
        where: {
          restaurantId,
          queueDate: params.dateKey,
          queueToken: { not: null },
        },
        orderBy: { queueToken: "desc" },
        select: { queueToken: true },
      });
      initialBase = Math.max(initialBase, last?.queueToken ?? 0);
    }

    await tx.dailyCounter.upsert({
      where: { id: counterId },
      create: {
        id: counterId,
        restaurantId,
        scope: params.scope,
        dateKey: params.dateKey,
        value: initialBase,
      },
      update: {},
    });
  }

  const incremented = await tx.dailyCounter.update({
    where: { id: counterId },
    data: { value: { increment: 1 } },
    select: { value: true },
  });

  return incremented.value;
}
