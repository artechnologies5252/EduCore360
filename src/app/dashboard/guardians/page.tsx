import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Parents & Guardians" description="Maintain guardian profiles and securely link guardians to students." capabilities={["Guardian directory", "Student\u2013guardian relationships", "Emergency contact details", "Parent portal access"]} />;
}
