import { VoiceEditor } from "@/components/app/voice-editor";
import { NeedsRestaurant } from "@/components/app/desk-gate";

export const metadata = { title: "Brand voice — Front of House" };

export default function VoicePage() {
  return (
    <NeedsRestaurant>
      <VoiceEditor />
    </NeedsRestaurant>
  );
}
