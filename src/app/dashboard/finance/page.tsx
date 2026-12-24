import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Fees & Payments" description="Manage fee structures, invoices, payments and allocations with controlled financial workflows." capabilities={["Fee categories and structures", "Student invoices", "Payment recording", "Payment allocation and reconciliation"]} />;
}
