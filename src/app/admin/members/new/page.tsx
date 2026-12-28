import { requireAdminPage } from "@/lib/require-admin";
import { AdminFrame, AdminTitle } from "../../AdminFrame";
import MemberAddForm from "./MemberAddForm";

export default async function AdminMemberNewPage() {
  await requireAdminPage("/admin/members/new");
  return (
    <AdminFrame current="members">
      <AdminTitle note="회원은 이름과 전화번호 뒤 4자리로 로그인하고 출석해요">회원 등록</AdminTitle>
      <MemberAddForm />
    </AdminFrame>
  );
}
