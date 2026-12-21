import type { Metadata, Viewport } from 'next';
import { Manrope, Inter, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  variable: '--font-devanagari',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://shreerammotors.in';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#10243A',
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Shree Ram Motors — Car Service & Repair in Shantipuram, Prayagraj',
    template: '%s | Shree Ram Motors, Prayagraj',
  },
  description:
    'Trusted multi-brand car servicing, periodic maintenance, engine diagnostics, AC repair, brakes, and digital job card tracking in Shantipuram, Phaphamau, Prayagraj, Uttar Pradesh.',
  keywords: [
    'Car service in Prayagraj',
    'Car repair workshop in Shantipuram',
    'Car servicing in Allahabad',
    'Multi-brand car service in Prayagraj',
    'Car AC repair in Prayagraj',
    'Car maintenance in Uttar Pradesh',
    'Shree Ram Motors Phaphamau',
  ],
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    alternateLocale: ['hi_IN'],
    siteName: 'Shree Ram Motors',
    title: 'Shree Ram Motors — Car Service & Repair Workshop in Prayagraj',
    description:
      'Transparent car servicing, online bay booking, pre-approved estimates, and live service tracking on Prayagraj–Pratapgarh Road, Shantipuram.',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Shree Ram Motors — Car Service in Shantipuram, Prayagraj',
    description:
      'Book reliable car servicing, AC repair, brake care, and track your vehicle repair status online in English or Hindi.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${inter.variable} ${notoSansDevanagari.variable}`}
    >
      <body className="min-h-screen bg-[#F5F6F8] text-[#1F2937] font-sans antialiased selection:bg-[#EA580C] selection:text-white">
        {children}
      </body>
    </html>
  );
}
