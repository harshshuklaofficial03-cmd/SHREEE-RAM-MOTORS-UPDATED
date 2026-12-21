import { ArrowLeft, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] p-6 text-center">
      <div className="w-12 h-12 rounded-lg bg-[#0F172A] flex items-center justify-center text-[#EA580C] mb-5">
        <Wrench className="w-6 h-6" aria-hidden="true" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-[#EA580C] mb-1">404</p>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
        Page not found
      </h1>
      <p className="text-sm text-[#64748B] max-w-md mt-2 mb-6">
        The requested page is unavailable or has been moved. Return to the Shree Ram Motors
        homepage or track an active vehicle service.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button href="/" variant="accent">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Home
        </Button>
        <Button href="/track" variant="outline">
          Track Your Service
        </Button>
      </div>
    </main>
  );
}
