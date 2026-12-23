'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  UserCheck,
  Lock,
  Mail,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SrmLogoHorizontal } from '@/components/brand/srm-brand';
import { canRoleAccessPath, type UserRole } from '@/lib/auth/permissions';
import { WORKSHOP_CONFIG } from '@/lib/config';
import { validateEmailAddress } from '@/lib/validation';

export type LoginPortal = 'ALL' | 'OWNER' | 'SUPERVISOR';

const PORTAL_META: Record<
  LoginPortal,
  {
    badge: string;
    title: string;
    description: string;
    submitLabel: string;
    placeholderEmail: string;
  }
> = {
  ALL: {
    badge: 'Workshop Staff Portal',
    title: 'Sign in to Shree Ram Motors',
    description:
      'Server-verified authentication for Admin (Business Owner) and Supervisor (Workshop Operations). Mechanics are managed internally and do not log in.',
    submitLabel: 'Sign In to Dashboard',
    placeholderEmail: 'name@shreerammotors.in',
  },
  OWNER: {
    badge: 'Admin / Owner Portal',
    title: 'Owner Command Sign-In',
    description:
      'Restricted to Business Owner (Admin) — complete business oversight, financial P&L reports, salary approvals, inventory cost margins, settings, and audit logs.',
    submitLabel: 'Sign In to Admin Dashboard',
    placeholderEmail: 'owner@shreerammotors.in',
  },
  SUPERVISOR: {
    badge: 'Supervisor Operations Desk',
    title: 'Workshop Supervisor Sign-In',
    description:
      'Daily workshop operations — customer bookings, pickup coordination, walk-ins, digital job cards, spare parts stock, counter billing, and attendance.',
    submitLabel: 'Sign In to Supervisor Dashboard',
    placeholderEmail: 'supervisor@shreerammotors.in',
  },
};

function isSafeRedirectForRole(candidate: string | null, role: UserRole): string | null {
  if (!candidate || !candidate.startsWith('/') || candidate.startsWith('//')) {
    return null;
  }
  try {
    const destination = new URL(candidate, window.location.origin);
    if (destination.origin !== window.location.origin) return null;
    const path = destination.pathname;
    const portal = path.split('/')[1] || '';
    if (!['admin', 'supervisor', 'dashboard', 'owner', 'manager'].includes(portal)) return null;
    if (path.endsWith('/login') || !canRoleAccessPath(role, path)) return null;
    return path + destination.search + destination.hash;
  } catch {
    return null;
  }
}

export function DashboardLoginForm({
  isDemoMode,
  portal = 'ALL',
}: {
  isDemoMode: boolean;
  portal?: LoginPortal;
}) {
  const defaultDemoEmail =
    portal === 'SUPERVISOR' ? 'supervisor@shreerammotors.in' : 'owner@shreerammotors.in';
  const [email, setEmail] = useState(isDemoMode ? defaultDemoEmail : '');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const meta = PORTAL_META[portal];

  const selectDemoRole = (role: 'OWNER' | 'SUPERVISOR') => {
    setErrorMsg('');
    if (role === 'OWNER') {
      setEmail('owner@shreerammotors.in');
    } else {
      setEmail('supervisor@shreerammotors.in');
    }
    setPassword('Password@123');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const emailRes = validateEmailAddress(email, { required: true });
    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!emailRes.valid && emailRes.error) nextFieldErrors.email = emailRes.error;
    if (!password.trim()) nextFieldErrors.password = 'Please enter your staff password.';
    setFieldErrors(nextFieldErrors);
    if (nextFieldErrors.email) {
      document.getElementById('login-email')?.focus();
      return;
    }
    if (nextFieldErrors.password) {
      document.getElementById('login-password')?.focus();
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailRes.value, password, portal }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        if (data.error?.fields) setFieldErrors(data.error.fields);
        setErrorMsg(
          data.error?.message || 'Invalid credentials. Please verify your email and password.',
        );
        setIsLoading(false);
        return;
      }

      const role = data.data?.user?.role || 'SUPERVISOR';
      const requestedNext = new URLSearchParams(window.location.search).get('next');
      const safeNext = isSafeRedirectForRole(requestedNext, role);
      const fallbackTarget = data.data?.redirectTo || (role === 'OWNER' ? '/admin' : '/supervisor');

      // Full page navigation so Server Components and Middleware read the fresh HttpOnly cookie immediately
      window.location.href = safeNext || fallbackTarget;
    } catch {
      setErrorMsg('Unable to reach authentication server. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col justify-center items-center px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between text-xs text-[#94A3B8]">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to {WORKSHOP_CONFIG.name}
          </Link>
          <span>Shantipuram, Prayagraj</span>
        </div>

        <Card className="border-[#1E293B] bg-white shadow-xl">
          <CardHeader className="border-b border-[#E2E8F0] pb-4">
            <div className="mb-2">
              <SrmLogoHorizontal />
            </div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
              {meta.badge}
            </div>
            <CardTitle className="text-xl text-[#0F172A] mt-1">{meta.title}</CardTitle>
            <CardDescription>{meta.description}</CardDescription>
          </CardHeader>

          <CardContent className="pt-5 space-y-4">
            {isDemoMode && (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                  Development Demo Account Profiles
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => selectDemoRole('OWNER')}
                    className={`flex flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors ${
                      email === 'owner@shreerammotors.in'
                        ? 'border-[#EA580C] bg-orange-50/70 text-[#0F172A]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      Admin (Owner)
                    </div>
                    <span className="text-[11px] text-[#64748B]">
                      Full finance, P&amp;L, settings &amp; permissions
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectDemoRole('SUPERVISOR')}
                    className={`flex flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors ${
                      email === 'supervisor@shreerammotors.in'
                        ? 'border-[#0F172A] bg-slate-100 text-[#0F172A]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                      <UserCheck className="w-3.5 h-3.5 text-[#0F172A]" aria-hidden="true" />
                      Manager (Ops)
                    </div>
                    <span className="text-[11px] text-[#64748B]">
                      Floor ops, job cards, parts issue &amp; billing
                    </span>
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <div>
                <Label htmlFor="login-email">Staff Email Address</Label>
                <div className="relative mt-1">
                  <Mail
                    className="w-4 h-4 text-[#94A3B8] absolute left-3 top-[21px] -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    error={fieldErrors.email}
                    onBlur={() => {
                      if (!email) return;
                      const res = validateEmailAddress(email, { required: true });
                      setFieldErrors((prev) => ({ ...prev, email: res.valid ? undefined : res.error }));
                    }}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    placeholder={meta.placeholderEmail}
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="login-password">Password</Label>
                <div className="relative mt-1">
                  <Lock
                    className="w-4 h-4 text-[#94A3B8] absolute left-3 top-[21px] -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    error={fieldErrors.password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                    placeholder="Enter staff password"
                    className="pl-9"
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="accent"
                size="lg"
                isLoading={isLoading}
                className="w-full"
              >
                {meta.submitLabel}
              </Button>
            </form>

            <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
              <span>Switch portal:</span>
              <div className="flex items-center gap-3">
                {portal !== 'OWNER' && (
                  <Link
                    href="/admin/login"
                    className="font-semibold text-[#0F172A] hover:text-[#EA580C] transition-colors"
                  >
                    Admin Login
                  </Link>
                )}
                {portal !== 'SUPERVISOR' && (
                  <Link
                    href="/supervisor/login"
                    className="font-semibold text-[#0F172A] hover:text-[#EA580C] transition-colors"
                  >
                    Supervisor Login
                  </Link>
                )}
                {portal !== 'ALL' && (
                  <Link
                    href="/dashboard/login"
                    className="text-[#64748B] hover:text-[#0F172A] transition-colors"
                  >
                    Unified Login
                  </Link>
                )}
              </div>
            </div>

            {isDemoMode && (
              <div className="rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2.5 text-[11px] text-[#64748B]">
                Development Demo Mode password:{' '}
                <code className="font-mono font-semibold text-[#0F172A]">Password@123</code>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
