import type { Metadata } from "next";
import { FeedbackPage } from "@/components/shared/feedback-page";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Feedback" };

export default async function DonorFeedbackPage() {
  return <FeedbackPage user={await requireRole("donor")} home="/donor" />;
}
