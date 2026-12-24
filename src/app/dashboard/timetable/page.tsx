import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Timetable" description="Plan class schedules, rooms, subjects and teacher periods." capabilities={["Timetable entries", "Class and arm schedules", "Teacher schedules", "Classroom allocation"]} />;
}
