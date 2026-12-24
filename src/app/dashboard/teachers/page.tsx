import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Teachers" description="Teacher profiles, subject assignments and teaching responsibilities." capabilities={["Teacher directory", "Teacher profiles", "Subject and class assignments", "Teaching workload"]} />;
}
