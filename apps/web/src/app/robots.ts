import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://shreerammotors.in';

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/services', '/about', '/gallery', '/contact', '/book', '/track'],
        disallow: [
          '/dashboard/',
          '/dashboard',
          '/admin/',
          '/admin',
          '/supervisor/',
          '/supervisor',
          '/owner/',
          '/owner',
          '/manager/',
          '/manager',
          '/api/',
          '/login',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
