import { Integrations } from "@/components/app/integrations";
import { connectedSources } from "@/lib/real";

export const metadata = { title: "Integrations — Front of House" };

export default function IntegrationsPage() {
  return <Integrations connected={connectedSources()} />;
}
