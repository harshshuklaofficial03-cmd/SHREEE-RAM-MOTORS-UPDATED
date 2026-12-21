'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          backgroundColor: '#F5F6F8',
          color: '#1F2937',
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '500px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '12px',
            padding: '28px',
            boxShadow: '0 1px 3px rgba(16, 36, 58, 0.08)',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              backgroundColor: '#10243A',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '0.04em',
              padding: '4px 10px',
              borderRadius: '6px',
            }}
          >
            SHREE RAM MOTORS
          </div>

          <h1
            style={{
              marginTop: '16px',
              marginBottom: '6px',
              fontSize: '22px',
              fontWeight: 700,
              color: '#1F2937',
            }}
          >
            Service temporarily unavailable
          </h1>
          <p
            style={{
              margin: '0 0 14px 0',
              fontSize: '14px',
              color: '#64748B',
            }}
            lang="hi"
          >
            सेवा में अस्थायी समस्या आई है। कृपया पेज को फिर से लोड करें।
          </p>

          <p
            style={{
              margin: 0,
              fontSize: '14px',
              lineHeight: 1.55,
              color: '#64748B',
            }}
          >
            We could not render this screen due to an unexpected interruption. No workshop
            records were lost.
          </p>

          {error.digest ? (
            <p
              style={{
                marginTop: '12px',
                padding: '8px 10px',
                backgroundColor: '#F5F6F8',
                borderRadius: '6px',
                fontFamily: 'monospace',
                fontSize: '12px',
                color: '#64748B',
              }}
            >
              Reference ID: {error.digest}
            </p>
          ) : null}

          <div
            style={{
              marginTop: '22px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <button
              type="button"
              onClick={() => reset()}
              style={{
                backgroundColor: '#EA580C',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 18px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reload Page
            </button>
            {/* A full navigation recovers even when the root layout has failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                backgroundColor: '#FFFFFF',
                color: '#10243A',
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                padding: '10px 16px',
                fontSize: '14px',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Return Home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
