'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (error.digest) {
      console.error('Dashboard boundary caught error:', error.digest);
    }
  }, [error.digest]);

  return (
    <div className="min-h-[65vh] bg-[#F5F6F8] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <span className="inline-flex items-center rounded-md bg-[#10243A] px-2.5 py-1 text-xs font-semibold tracking-wide text-white">
            WORKSHOP CONSOLE
          </span>
          <span className="text-xs font-medium text-[#64748B]">Protected Workspace</span>
        </div>

        <h1 className="mt-4 font-heading text-xl font-bold text-[#1F2937]">
          Dashboard section failed to load
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
          This workshop module encountered a temporary data or connectivity interruption.
          Database records and permissions remain enforced.
        </p>

        {error.digest ? (
          <p className="mt-3 rounded-md bg-[#F5F6F8] px-3 py-2 font-mono text-xs text-[#64748B]">
            Reference ID: {error.digest}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#EA580C] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#c2410c]"
          >
            Retry Module
          </button>
          <Link
            href="/dashboard"
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#10243A] transition hover:bg-[#F5F6F8]"
          >
            Dashboard Home
          </Link>
          <Link
            href="/dashboard/login"
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#64748B] transition hover:bg-[#F5F6F8]"
          >
            Staff Sign-in
          </Link>
        </div>
      </div>
    </div>
  );
}
