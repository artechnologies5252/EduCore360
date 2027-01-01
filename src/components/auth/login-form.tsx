
"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function makeTeacherInternalEmail(employeeNumber: string): string {
  const encoded = Buffer.from(employeeNumber.trim(), "utf8").toString("hex");
  return `teacher-${encoded}@login.educore360.invalid`;
}

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setBusy(true);
    setError("");

    try {
      const identifier = loginId.trim();

      if (!identifier) {
        throw new Error("Enter your email address or Employee Number.");
      }

      // Email login remains available for administrators.
      // Employee Numbers use the same internal email format
      // as the teacher account provisioning action.
      const email = identifier.includes("@")
        ? identifier.toLowerCase()
        : makeTeacherInternalEmail(identifier);

      const supabase = createClient();

      const { error: signInError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (signInError) throw signInError;

      router.replace(params.get("next") || "/dashboard");
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to sign in."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block text-sm font-medium">
        Email address or Employee Number

        <input
          type="text"
          autoComplete="username"
          required
          value={loginId}
          onChange={(event) => setLoginId(event.target.value)}
          className="mt-2 w-full rounded-xl border border-line px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
          placeholder="Email or TCH/DEMO/004"
        />
      </label>

      <label className="block text-sm font-medium">
        Password

        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-2 w-full rounded-xl border border-line px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
          placeholder="Enter your password"
        />
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-brand px-4 py-3 font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>

      <p className="text-xs leading-5 text-muted">
        Access is controlled by your school's account permissions.
        Contact your school administrator if you need an account.
      </p>
    </form>
  );
}
