import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Notifications" description="View personal notifications and manage read status." capabilities={["Personal notification inbox", "Mark as read", "Notification references", "Read status"]} />;
}
