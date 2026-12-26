import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { liveBus } from "@/lib/events";
import { enforceRateLimit, PUBLIC_WAITER_CALL_RULE } from "@/lib/rate-limit";

const waiterSchema = z.object({
  tableCode: z.string().min(1),
  reason: z.enum(["WATER", "BILL", "CUTLERY", "HELP"]),
  note: z.string().max(180).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = waiterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const normalizedCode = parsed.data.tableCode.trim().toUpperCase();
    const limited = await enforceRateLimit(request, PUBLIC_WAITER_CALL_RULE, normalizedCode);
    if (limited) return limited;

    const table = await prisma.floorTable.findFirst({
      where: { code: normalizedCode },
    });
    if (!table) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const call = await prisma.waiterCall.create({
      data: {
        tableId: table.id,
        reason: parsed.data.reason,
        note: parsed.data.note?.trim() || null,
        status: "OPEN",
      },
      include: { table: { select: { id: true, code: true, label: true } } },
    });

    if (parsed.data.reason === "BILL") {
      await prisma.floorTable.update({
        where: { id: table.id },
        data: { status: "BILL_REQUESTED" },
      });
      liveBus.emit("table:updated", { id: table.id, status: "BILL_REQUESTED" });
    }

    liveBus.emit("waiter:created", {
      id: call.id,
      tableCode: table.code,
      reason: call.reason,
    });

    return NextResponse.json({ call }, { status: 201 });
  } catch (err) {
    console.error("Waiter call error:", err);
    return NextResponse.json({ error: "Could not send waiter call" }, { status: 500 });
  }
}
