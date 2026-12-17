import { Analytics } from "@/components/app/analytics";
import { NeedsRestaurant } from "@/components/app/desk-gate";

export const metadata = { title: "Analytics — Front of House" };

export default function AnalyticsPage() {
  return (
    <NeedsRestaurant>
      <Analytics />
    </NeedsRestaurant>
  );
}
