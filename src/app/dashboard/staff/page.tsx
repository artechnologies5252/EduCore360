import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Staff & Roles" description="Manage non-teaching staff, user profiles and school role assignments." capabilities={["Staff directory", "User profile administration", "Role assignment", "Access review"]} />;
}
