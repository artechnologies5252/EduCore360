
import { Suspense } from "react";
import LoginForm from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <main className="min-h-screen grid lg:grid-cols-2 bg-white">
      <section className="hidden lg:flex flex-col justify-between bg-brand-dark p-14 text-white">
        <div className="text-xl font-bold tracking-tight">
          EduCore<span className="text-emerald-300">360</span>
        </div>

        <div className="max-w-lg">
          <p className="text-sm uppercase tracking-[.22em] text-emerald-200">
            One connected school
          </p>

          <h1 className="mt-5 text-5xl font-semibold leading-tight">
            A clearer way to manage learning.
          </h1>

          <p className="mt-6 text-emerald-50/80 leading-7">
            Bring school operations, teaching, communication and administration
            together in one secure workspace.
          </p>
        </div>

        <p className="text-xs text-emerald-100/70">
          EduCore360 School Management System
        </p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden text-xl font-bold">
            EduCore<span className="text-brand">360</span>
          </div>

          <h2 className="text-3xl font-semibold">Welcome back</h2>

          <p className="mt-2 text-muted">
            Sign in to continue to your school workspace.
          </p>

          <div className="mt-8">
            <Suspense
              fallback={
                <div className="py-8 text-center text-muted">
                  Loading login form...
                </div>
              }
            >
              <LoginForm />
            </Suspense>
          </div>
        </div>
      </section>
    </main>
  );
}
