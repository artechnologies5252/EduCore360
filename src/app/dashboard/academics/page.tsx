import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Classes & Subjects" description="Configure academic sessions, terms, classes, arms and subjects." capabilities={["Academic sessions and terms", "Classes and class arms", "Subject catalogue", "Class-subject mapping"]} />;
}
