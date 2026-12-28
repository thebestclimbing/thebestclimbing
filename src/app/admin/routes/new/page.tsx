import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/require-admin";
import RouteForm from "../RouteForm";

export default async function AdminRouteNewPage() {
  if (!(await requireAdmin())) redirect("/login?next=/admin/routes/new");
  return <RouteForm />;
}
