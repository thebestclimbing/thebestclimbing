import { requireAdminPage } from "@/lib/require-admin";
import RouteForm from "../RouteForm";

export default async function AdminRouteNewPage() {
  await requireAdminPage("/admin/routes/new");
  return <RouteForm />;
}
