import { RealReviews } from "@/components/app/real-reviews";
import { connectedSources } from "@/lib/real";

export const metadata = { title: "Real reviews — Front of House" };

export default function RealReviewsPage() {
  return <RealReviews sources={connectedSources()} />;
}
