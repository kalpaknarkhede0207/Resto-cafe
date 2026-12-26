import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { liveBus } from "@/lib/events";
import { enforceRateLimit, PUBLIC_RATING_RULE } from "@/lib/rate-limit";

const ratingSchema = z.object({
  tableCode: z.string().optional(),
  orderId: z.string().optional(),
  stars: z.number().int().min(1).max(5),
  comment: z.string().max(400).optional(),
});

export async function POST(request: Request) {
  const limited = await enforceRateLimit(request, PUBLIC_RATING_RULE);
  if (limited) return limited;

  try {
    const body = await request.json();
    const parsed = ratingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid rating" }, { status: 400 });
    }

    const rating = await prisma.rating.create({
      data: {
        tableCode: parsed.data.tableCode?.toUpperCase() || null,
        orderId: parsed.data.orderId || null,
        stars: parsed.data.stars,
        comment: parsed.data.comment?.trim() || null,
      },
    });

    liveBus.emit("rating:created", { id: rating.id, stars: rating.stars });
    return NextResponse.json({ rating }, { status: 201 });
  } catch (err) {
    console.error("Rating error:", err);
    return NextResponse.json({ error: "Could not save rating" }, { status: 500 });
  }
}
