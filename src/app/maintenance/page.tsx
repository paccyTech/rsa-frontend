
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

type SearchParams = Promise<{
  message?: string | string[];
}>;

export default async function MaintenancePage({ searchParams }: { searchParams: SearchParams }) {
  const resolvedSearchParams = await searchParams;
  const rawMessage = Array.isArray(resolvedSearchParams.message)
    ? resolvedSearchParams.message[0]
    : resolvedSearchParams.message;
  const message = rawMessage ?? null;

  const displayMessage = message?.trim()?.length
    ? message
    : 'The platform is undergoing scheduled maintenance. Please try again later or contact the platform team for details.';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-12 text-white">
      <div className="w-full max-w-3xl rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-10 shadow-2xl">
        <div className="mb-8 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-400">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-white">System maintenance in progress</h1>
            <p className="text-sm text-slate-400">Our team is performing critical updates to keep the RSA delivery platform secure and reliable.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-slate-200">
          <p className="whitespace-pre-line text-base leading-relaxed">{displayMessage}</p>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-400">
          <p>
            Super administrators can still access the system to lift maintenance when the platform is ready.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-4 py-2 font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            Return to login
          </Link>
        </div>
      </div>
    </main>
  );
}
