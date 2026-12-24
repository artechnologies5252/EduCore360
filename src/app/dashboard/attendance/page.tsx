import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Attendance" description="Manage attendance sessions and student attendance records." capabilities={["Create attendance sessions", "Record daily attendance", "Review attendance history", "Attendance summaries"]} />;
}
