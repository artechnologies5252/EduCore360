import ModulePage from "@/components/dashboard/module-page";

export default function Page() {
  return <ModulePage title="Announcements" description="Publish school communications with audience-aware access." capabilities={["Create announcements", "Choose target audience", "Publish and archive", "Announcement history"]} />;
}
