import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="School Settings" description="Configure school identity and foundational administrative settings." capabilities={["School profile", "Academic configuration", "Grading configuration", "Operational preferences"]} />;
}
