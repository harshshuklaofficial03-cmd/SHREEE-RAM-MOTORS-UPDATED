'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, MapPin, Clock, Phone, Globe, ArrowRight } from 'lucide-react';
import { WORKSHOP_CONFIG } from '@/lib/config';
import { useLanguage } from '@/components/public/language-context';
import { Button } from '@/components/ui/button';

export function PublicHeader() {
  const pathname = usePathname();
  const { lang, setLang, copy } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const navLinks = [
    { href: '/', label: copy.nav.home, exact: true },
    { href: '/services', label: copy.nav.services, exact: false },
    { href: '/about', label: copy.nav.about, exact: false },
    { href: '/gallery', label: copy.nav.gallery, exact: false },
    { href: '/contact', label: copy.nav.contact, exact: false },
    { href: '/track', label: copy.nav.track, exact: false },
  ];

  React.useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const hoursText =
    lang === 'hi'
      ? WORKSHOP_CONFIG.operatingHours.weekdaysHi
      : WORKSHOP_CONFIG.operatingHours.weekdays;

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-[#E2E8F0]">
      {/* Slim Navy Utility Bar (Desktop) */}
      <div className="hidden lg:block bg-[#10243A] text-[#E2E8F0] text-xs border-b border-[#1E3A5F]">
        <div className="max-w-7xl mx-auto px-6 h-9 flex items-center justify-between gap-6">
          <div className="flex items-center gap-6 truncate">
            <span className="inline-flex items-center gap-1.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
              <span className="truncate">{WORKSHOP_CONFIG.addressShort}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
              <span>{hoursText}</span>
            </span>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            {WORKSHOP_CONFIG.hasVerifiedPhone && (
              <a
                href={`tel:${WORKSHOP_CONFIG.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-[#FB923C] transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                {WORKSHOP_CONFIG.phone}
              </a>
            )}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded border border-[#2C4766] bg-[#0B192B] p-0.5 text-[11px]"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-[#EA580C] text-white' : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                aria-pressed={lang === 'hi'}
                className={`px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer ${
                  lang === 'hi' ? 'bg-[#EA580C] text-white' : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Shree Ram Motors Brand Mark */}
          <Link href="/" prefetch={true} className="flex items-center gap-2.5 shrink-0">
            <span className="w-9 h-9 rounded bg-[#10243A] text-white font-heading font-extrabold text-xs tracking-tight flex items-center justify-center border-b-2 border-[#EA580C]">
              SRM
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-heading text-base font-extrabold tracking-tight text-[#10243A]">
                {copy.brandName}
              </span>
              <span className="text-[11px] font-medium text-[#64748B] mt-0.5">
                {copy.brandLocationShort}
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = link.exact
                ? pathname === link.href
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch={true}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-3 py-2 text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap ${
                    isActive
                      ? 'text-[#10243A] bg-[#F1F5F9] font-semibold'
                      : 'text-[#64748B] hover:text-[#1F2937] hover:bg-[#F5F6F8]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop / Tablet Primary CTA */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <Button
              href="/book"
              variant="accent"
              size="sm"
              className="min-h-[42px] px-4 text-xs"
            >
              {copy.nav.book}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </div>

          {/* Mobile & Tablet Controls */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              aria-label={lang === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-md border border-[#E2E8F0] bg-[#F5F6F8] text-xs font-bold text-[#10243A] hover:bg-[#E2E8F0] transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
              <span>{lang === 'en' ? 'हिन्दी' : 'EN'}</span>
            </button>

            <Button
              href="/book"
              variant="accent"
              size="sm"
              className="hidden sm:inline-flex min-h-[44px] px-3.5 text-xs"
            >
              {copy.nav.book}
            </Button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#10243A] hover:bg-[#F5F6F8] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-4 space-y-3 animate-fade-in"
        >
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const isActive = link.exact
                ? pathname === link.href
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch={true}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center min-h-[46px] px-3 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#F1F5F9] text-[#10243A] font-semibold'
                      : 'text-[#1F2937] hover:bg-[#F5F6F8]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
            <Button
              href="/book"
              variant="accent"
              size="lg"
              className="w-full justify-center min-h-[48px]"
            >
              {copy.nav.book}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <div className="text-xs text-[#64748B] space-y-1 pt-1">
              <p className="font-semibold text-[#1F2937]">{WORKSHOP_CONFIG.addressShort}</p>
              <p>{hoursText}</p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
