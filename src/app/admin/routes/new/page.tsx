import { requireAdminPage } from "@/lib/require-admin";
import { loadFormulaSeasons } from "../formula-seasons";
import RouteForm from "../RouteForm";

export default async function AdminRouteNewPage() {
  await requireAdminPage("/admin/routes/new");
  return <RouteForm seasons={await loadFormulaSeasons()} />;
}
