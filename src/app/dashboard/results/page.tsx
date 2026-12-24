import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Examinations & Results" description="Manage examinations, assessments, grading and published results." capabilities={["Examination setup", "Assessment entry", "Grading scales", "Result review and publication"]} />;
}
