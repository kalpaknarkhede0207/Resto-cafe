import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getDashboardSnapshot } from "@/lib/dashboard-data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login");
  }

  const snapshot = await getDashboardSnapshot();
  return <DashboardShell initialSnapshot={snapshot} />;
}
