import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Students" description="Student records, enrolment, class placement and student lifecycle management." capabilities={["Student directory and profiles", "Admissions and enrolment", "Class and arm placement", "Student status and history"]} />;
}
