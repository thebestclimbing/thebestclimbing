import LogDetail from "../../LogDetail";

export default async function LogDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LogDetail kind="outdoor" id={id} />;
}
