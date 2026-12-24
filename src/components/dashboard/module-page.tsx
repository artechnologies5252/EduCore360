import { Construction } from "lucide-react";

export default function ModulePage({ title, description, capabilities }: { title: string; description: string; capabilities: string[] }) {
  return <div className="space-y-6">
    <div><p className="text-sm font-medium text-brand">EduCore360 workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p></div>
    <div className="rounded-2xl border border-line bg-white p-7 shadow-soft">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-amber-50 p-3 text-amber-700"><Construction size={22}/></span><div><h2 className="font-semibold">Module foundation created</h2><p className="mt-1 text-sm text-muted">The next development stage will connect these workflows to your live schema.</p></div></div>
      <div className="mt-7 grid gap-3 md:grid-cols-2">
        {capabilities.map((item,i)=><div key={item} className="flex items-center gap-3 rounded-xl bg-canvas p-4"><span className="h-2 w-2 rounded-full bg-brand"/><span className="text-sm">{item}</span></div>)}
      </div>
      <p className="mt-6 text-xs leading-5 text-muted">No sample student, guardian, staff or financial records are created by this starter. Use synthetic test accounts until access-control testing is complete.</p>
    </div>
  </div>;
}
