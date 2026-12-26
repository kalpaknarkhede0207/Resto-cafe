import { NextResponse } from "next/server";
import { getStaffSession } from "@/lib/staff-auth";

export async function GET() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    member: {
      id: session.id,
      name: session.name,
      role: session.role,
      assignedTables: session.assignedTables,
    },
  });
}
