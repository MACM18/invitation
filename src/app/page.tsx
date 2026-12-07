import { WeddingInvitation } from "@/components/WeddingInvitation";
import { getWeddingData } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const wedding = await getWeddingData();
  return <WeddingInvitation wedding={wedding} isDemo={wedding.isDemo} />;
}
