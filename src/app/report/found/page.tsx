import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth/session";
import { ReportForm } from "@/components/items/report-form";

export const metadata: Metadata = {
  title: "Report Found Item",
};

export const dynamic = "force-dynamic";

export default async function ReportFoundPage() {
  const session = await getSessionContext();
  if (session.configured && !session.user) {
    redirect("/login?next=/report/found");
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <ReportForm mode="found" configured={session.configured} />
    </div>
  );
}
