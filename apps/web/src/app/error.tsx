'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (error.digest) {
      console.error('Application boundary caught error:', error.digest);
    }
  }, [error.digest]);

  return (
    <main className="min-h-[70vh] bg-[#F5F6F8] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-sm">
        <div className="inline-flex items-center gap-2 rounded-md bg-[#10243A] px-2.5 py-1 text-xs font-semibold tracking-wide text-white">
          SHREE RAM MOTORS
        </div>

        <h1 className="mt-4 font-heading text-2xl font-bold text-[#1F2937]">
          Unable to load this page right now
        </h1>
        <p className="mt-1.5 text-sm font-medium text-[#64748B]" lang="hi">
          इस समय यह पेज लोड नहीं हो सका। कृपया पुनः प्रयास करें।
        </p>

        <p className="mt-4 text-sm leading-relaxed text-[#64748B]">
          A temporary connection or service issue prevented this view from loading. Your
          submitted records remain safe. Please retry or return to the homepage.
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
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#EA580C] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#c2410c]"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#10243A] transition hover:bg-[#F5F6F8]"
          >
            Go to Home
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:bg-[#F5F6F8]"
          >
            Contact Workshop
          </Link>
        </div>
      </div>
    </main>
  );
}
