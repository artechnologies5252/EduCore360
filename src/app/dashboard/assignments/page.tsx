import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Assignments" description="Publish class assignments and manage student submissions and teacher feedback." capabilities={["Create assignments", "Student submissions", "Teacher grading", "Feedback and status"]} />;
}
