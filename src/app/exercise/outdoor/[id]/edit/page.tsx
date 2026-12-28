import LogEdit from "../../../LogEdit";

export default async function LogEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LogEdit kind="outdoor" id={id} />;
}
