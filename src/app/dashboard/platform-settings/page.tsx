
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import {
  requireUserContext,
  hasAnyRole,
} from "@/lib/auth/require-user-context";

export const dynamic = "force-dynamic";

function Status({
  ready,
  detail,
  note,
}: {
  ready: boolean;
  detail: string;
  note?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line py-4 last:border-0">
      <div>
        <p className="text-sm font-semibold">{detail}</p>
        <p className="mt-1 text-xs text-muted">
          {note ||
            (ready
              ? "Environment variable detected"
              : "Not configured in this deployment")}
        </p>
      </div>

      <span
        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
          ready
            ? "bg-emerald-50 text-emerald-700"
            : "bg-amber-50 text-amber-800"
        }`}
      >
        {ready ? "Configured" : "Pending"}
      </span>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="mb-2">
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-xs text-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}

export default async function PlatformSettingsPage() {
  const context = await requireUserContext();

  if (!hasAnyRole(context, ["super_admin"])) {
    redirect("/dashboard");
  }

  const checks = {
    supabase: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
    serviceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    appUrl: Boolean(process.env.NEXT_PUBLIC_APP_URL),
    flutterwaveSecret: Boolean(process.env.FLUTTERWAVE_SECRET_KEY),
    flutterwaveHash: Boolean(process.env.FLUTTERWAVE_SECRET_HASH),
    flutterwavePublic: Boolean(
      process.env.NEXT_PUBLIC_FLUTTERWAVE_PUBLIC_KEY ||
        process.env.FLUTTERWAVE_PUBLIC_KEY
    ),
  };

  const gatewayReady =
    checks.flutterwaveSecret &&
    checks.flutterwaveHash &&
    checks.flutterwavePublic;

  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="text-sm font-medium text-brand">
          Platform administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Platform Settings
        </h1>
        <p className="mt-2 text-sm text-muted">
          Review global application configuration and integration readiness.
          Secret values are never displayed or editable from this page.
        </p>
      </header>

      <Section
        title="Application & infrastructure"
        description="Read-only checks of the deployment environment."
      >
        <Status
          ready={checks.supabase}
          detail="Supabase project URL and public anonymous key"
        />
        <Status
          ready={checks.serviceRole}
          detail="Supabase service-role key"
          note="Server-only credential. Never expose it to the browser."
        />
        <Status
          ready={checks.appUrl}
          detail="Canonical application URL"
        />
      </Section>

      <Section
        title="Payment gateway — Flutterwave"
        description="Credentials are read from deployment environment variables only."
      >
        <Status
          ready={checks.flutterwavePublic}
          detail="Flutterwave public key"
        />
        <Status
          ready={checks.flutterwaveSecret}
          detail="Flutterwave secret key"
          note="Secret value is not displayed."
        />
        <Status
          ready={checks.flutterwaveHash}
          detail="Flutterwave webhook secret hash"
          note="Webhook signature verification is required before processing live events."
        />

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          <p className="font-semibold">
            {gatewayReady
              ? "Credentials detected — integration still requires testing"
              : "Online payment collection is not ready"}
          </p>
          <p className="mt-1">
            {gatewayReady
              ? "Presence of credentials does not prove that checkout, server-side transaction verification, webhook signatures, duplicate protection or reconciliation are working."
              : "Configure the required credentials in Vercel environment settings after the Flutterwave business account is ready. Do not paste secret keys into this page or GitHub."}
          </p>
        </div>
      </Section>

      <Section
        title="Platform security"
        description="Operational safeguards for production."
      >
        <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted">
          <li>
            Only Super Admins can access this platform settings page.
          </li>
          <li>
            Secret credentials remain in server-side deployment environment
            variables.
          </li>
          <li>
            Database Row Level Security and server-side role checks must
            enforce authorization; navigation visibility is not security.
          </li>
          <li>
            Apply reviewed SQL migrations to the correct Supabase project and
            verify their effects before enabling new workflows.
          </li>
          <li>
            Keep production backups and test schema changes in a staging
            environment first.
          </li>
        </ul>
      </Section>

      <p className="text-xs leading-5 text-muted">
        This release is a secure read-only configuration dashboard.
        Persistent editable platform preferences are not written because no
        platform_settings table or approved settings schema has been
        established yet.
      </p>
    </main>
  );
}
