import { RankingPage } from "@/components/ranking/RankingPage";

export default async function Page({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  return <RankingPage type="outdoor" seasonId={(await searchParams).season} />;
}
