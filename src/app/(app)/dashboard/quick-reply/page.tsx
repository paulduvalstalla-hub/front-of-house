import { QuickReply } from "@/components/app/quick-reply";
import { NeedsRestaurant } from "@/components/app/desk-gate";

export const metadata = { title: "Quick reply — Front of House" };

export default function QuickReplyPage() {
  return (
    <NeedsRestaurant>
      <QuickReply />
    </NeedsRestaurant>
  );
}
