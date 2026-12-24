"use client";

export default function AccountError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <h2 className="font-semibold text-red-900">Unable to load account details</h2>
        <p className="mt-2 text-sm text-red-800">
          Please check your connection and try again. Your account data has not been changed.
        </p>
        <button onClick={() => reset()} className="mt-4 rounded-lg bg-red-800 px-4 py-2 text-sm font-medium text-white">
          Try again
        </button>
      </div>
    </main>
  );
}
