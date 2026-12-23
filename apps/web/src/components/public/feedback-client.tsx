'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ExternalLink, MessageSquareHeart, Star } from 'lucide-react';
import { useLanguage } from '@/components/public/language-context';
import type { FeedbackLinkAccessDto } from '@/lib/domain-types';

type RatingKey =
  | 'overallRating'
  | 'serviceQualityRating'
  | 'staffBehaviourRating'
  | 'pricingRating'
  | 'deliveryRating';

interface RatingCategoryMeta {
  key: RatingKey;
  en: string;
  hi: string;
  hintEn: string;
  hintHi: string;
}

const RATING_CATEGORIES: RatingCategoryMeta[] = [
  {
    key: 'overallRating',
    en: 'Overall Experience',
    hi: 'कुल अनुभव',
    hintEn: 'How satisfied are you with your visit overall?',
    hintHi: 'आप अपनी पूरी सर्विस से कितने संतुष्ट हैं?',
  },
  {
    key: 'serviceQualityRating',
    en: 'Service & Repair Quality',
    hi: 'सर्विस और रिपेयर गुणवत्ता',
    hintEn: 'Workmanship, inspection clarity, and vehicle performance',
    hintHi: 'काम की गुणवत्ता, जांच की स्पष्टता और गाड़ी का प्रदर्शन',
  },
  {
    key: 'staffBehaviourRating',
    en: 'Staff Behaviour & Communication',
    hi: 'स्टाफ़ का व्यवहार और संवाद',
    hintEn: 'Courtesy, updates, and helpfulness of our team',
    hintHi: 'टीम का व्यवहार, अपडेट और सहयोग',
  },
  {
    key: 'pricingRating',
    en: 'Pricing & Billing Transparency',
    hi: 'कीमत और बिलिंग पारदर्शिता',
    hintEn: 'Fairness of estimate, parts pricing, and final invoice',
    hintHi: 'अनुमान, पुर्जों की कीमत और अंतिम बिल की पारदर्शिता',
  },
  {
    key: 'deliveryRating',
    en: 'Delivery & Timeliness',
    hi: 'डिलीवरी और समयबद्धता',
    hintEn: 'On-time handover and vehicle cleanliness at delivery',
    hintHi: 'समय पर डिलीवरी और गाड़ी की सफ़ाई',
  },
];

function StarPicker({
  id,
  label,
  hint,
  value,
  error,
  lang,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: number;
  error?: string;
  lang: 'en' | 'hi';
  onChange: (rating: number) => void;
}) {
  return (
    <div id={id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="text-sm font-bold text-[#10243A]">{label}</span>
          <span className="ml-1 text-[#EA580C]">*</span>
          <p className="text-xs text-slate-600 mt-0.5">{hint}</p>
        </div>
        {value > 0 && (
          <span className="text-xs font-bold text-[#EA580C] tabular-nums">
            {value} / 5
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 pt-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= value;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={lang === 'hi' ? `${star} स्टार` : `${star} ${star === 1 ? 'star' : 'stars'}`}
              onClick={() => onChange(star)}
              className={`min-h-[44px] min-w-[44px] flex-1 sm:flex-none sm:px-3 inline-flex items-center justify-center rounded-md border transition-colors ${
                active
                  ? 'border-[#EA580C] bg-orange-50 text-[#EA580C]'
                  : 'border-slate-200 bg-[#F8FAFC] text-slate-400 hover:border-slate-300 hover:text-slate-600'
              }`}
            >
              <Star className={`w-5 h-5 ${active ? 'fill-[#EA580C]' : ''}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function FeedbackClient() {
  const { lang } = useLanguage();
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState('');
  const [accessData, setAccessData] = useState<FeedbackLinkAccessDto | null>(null);

  const [ratings, setRatings] = useState<Record<RatingKey, number>>({
    overallRating: 0,
    serviceQualityRating: 0,
    staffBehaviourRating: 0,
    pricingRating: 0,
    deliveryRating: 0,
  });
  const [comment, setComment] = useState('');
  const [publicConsent, setPublicConsent] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedGoogleUrl, setSubmittedGoogleUrl] = useState('');
  const [submittedDone, setSubmittedDone] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const rawToken = window.location.hash.slice(1).trim();
    if (!rawToken) {
      setAccessError(
        lang === 'hi'
          ? 'कृपया कार्यशाला द्वारा भेजा गया पूरा फ़ीडबैक लिंक खोलें।'
          : 'Open the complete feedback link sent by Shree Ram Motors.',
      );
      setLoading(false);
      return;
    }
    setToken(rawToken);
    fetch('/api/feedback-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'READ', token: rawToken }),
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error?.message || 'This feedback link is unavailable or expired.');
        }
        if (!controller.signal.aborted) {
          setAccessData(json.data);
          setSubmittedGoogleUrl(json.data.googleReviewUrl || '');
          if (json.data.alreadySubmitted) setSubmittedDone(true);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setAccessError(err instanceof Error ? err.message : 'Unable to open feedback link.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [lang]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    for (const cat of RATING_CATEGORIES) {
      if (ratings[cat.key] < 1 || ratings[cat.key] > 5) {
        nextErrors[cat.key] =
          lang === 'hi'
            ? `कृपया "${cat.hi}" के लिए 1 से 5 स्टार चुनें।`
            : `Please select 1 to 5 stars for ${cat.en}.`;
      }
    }
    if (comment.length > 0 && !comment.trim()) {
      nextErrors.comment =
        lang === 'hi'
          ? 'समीक्षा केवल खाली स्पेस नहीं हो सकती।'
          : 'Written feedback cannot be only spaces.';
    } else if (comment.trim().length > 0 && comment.trim().length < 3) {
      nextErrors.comment =
        lang === 'hi'
          ? 'कृपया कम से कम 3 अक्षर लिखें या इसे खाली छोड़ें।'
          : 'Please write at least 3 characters or leave it blank.';
    }

    setFieldErrors(nextErrors);
    setSubmitError('');
    if (Object.keys(nextErrors).length > 0) {
      const firstKey = Object.keys(nextErrors)[0];
      document.getElementById(`fb-${firstKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SUBMIT',
          token,
          ...ratings,
          comment: comment.trim(),
          publicConsent,
          language: lang,
        }),
        referrerPolicy: 'no-referrer',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (json.error?.fields) setFieldErrors(json.error.fields);
        setSubmitError(
          json.error?.message ||
            (lang === 'hi' ? 'फ़ीडबैक सहेजा नहीं जा सका।' : 'Unable to submit feedback.'),
        );
        return;
      }
      setSubmittedGoogleUrl(json.data.googleReviewUrl || accessData?.googleReviewUrl || '');
      setSubmittedDone(true);
    } catch {
      setSubmitError(
        lang === 'hi' ? 'नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।' : 'Network error. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 text-center">
        <p className="text-sm text-slate-600" role="status">
          {lang === 'hi' ? 'फ़ीडबैक फ़ॉर्म लोड हो रहा है…' : 'Loading your service feedback form…'}
        </p>
      </section>
    );
  }

  if (accessError || !accessData) {
    return (
      <section className="mx-auto max-w-xl px-4 py-14">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center space-y-3" role="alert">
          <h1 className="font-heading text-xl font-bold text-[#10243A]">
            {lang === 'hi' ? 'फ़ीडबैक लिंक उपलब्ध नहीं है' : 'Feedback Link Unavailable'}
          </h1>
          <p className="text-sm text-red-800">{accessError}</p>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-md bg-[#10243A] px-5 min-h-[44px] text-xs font-bold text-white"
          >
            {lang === 'hi' ? 'होमपेज पर जाएँ' : 'Back to Homepage'}
          </Link>
        </div>
      </section>
    );
  }

  const googleUrl = submittedGoogleUrl || accessData.googleReviewUrl;

  if (submittedDone) {
    return (
      <section className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-heading text-2xl font-extrabold text-[#10243A]">
              {lang === 'hi' ? 'आपके फ़ीडबैक के लिए धन्यवाद!' : 'Thank You for Your Feedback!'}
            </h1>
            <p className="text-sm text-slate-600">
              {lang === 'hi'
                ? `जॉब कार्ड ${accessData.jobCardNumber} (${accessData.carModel || accessData.registrationNumber}) के लिए आपकी समीक्षा प्राप्त हो गई है।`
                : `Your review for Job Card ${accessData.jobCardNumber}${accessData.carModel ? ` (${accessData.carModel})` : ''} has been recorded.`}
            </p>
          </div>

          {googleUrl && (
            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
              <p className="text-xs sm:text-sm font-semibold text-[#10243A]">
                {lang === 'hi'
                  ? 'क्या आप Google पर भी अपना अनुभव साझा करना चाहेंगे?'
                  : 'Would you also like to share your experience on Google Reviews?'}
              </p>
              <a
                href={googleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-bold px-5 min-h-[44px] w-full sm:w-auto transition-colors"
              >
                <span>{lang === 'hi' ? 'Google पर समीक्षा लिखें' : 'Leave a Google Review'}</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          )}

          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[#10243A] text-xs font-bold px-5 min-h-[42px]"
            >
              {lang === 'hi' ? 'श्री राम मोटर्स होमपेज' : 'Return to Shree Ram Motors'}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <div className="space-y-6">
        <div className="rounded-xl bg-[#10243A] text-white p-6 space-y-2 shadow-sm">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#FB923C]">
            <MessageSquareHeart className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? 'ग्राहक सेवा प्रतिक्रिया' : 'Customer Service Feedback'}</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">
            {lang === 'hi'
              ? `नमस्ते ${accessData.customerName}, आपका अनुभव कैसा रहा?`
              : `Hi ${accessData.customerName}, how was your service?`}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            {lang === 'hi'
              ? `जॉब कार्ड: ${accessData.jobCardNumber}${accessData.carModel ? ` • ${accessData.carModel}` : ''}${accessData.registrationNumber ? ` (${accessData.registrationNumber})` : ''}`
              : `Job Card: ${accessData.jobCardNumber}${accessData.carModel ? ` • ${accessData.carModel}` : ''}${accessData.registrationNumber ? ` (${accessData.registrationNumber})` : ''}`}
          </p>
        </div>

        {submitError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-medium text-red-800" role="alert">
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {RATING_CATEGORIES.map((cat) => (
            <StarPicker
              key={cat.key}
              id={`fb-${cat.key}`}
              label={lang === 'hi' ? cat.hi : cat.en}
              hint={lang === 'hi' ? cat.hintHi : cat.hintEn}
              value={ratings[cat.key]}
              error={fieldErrors[cat.key]}
              lang={lang}
              onChange={(val) => {
                setRatings((prev) => ({ ...prev, [cat.key]: val }));
                if (fieldErrors[cat.key]) {
                  setFieldErrors((prev) => ({ ...prev, [cat.key]: '' }));
                }
              }}
            />
          ))}

          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
            <label htmlFor="fb-comment" className="block text-sm font-bold text-[#10243A]">
              {lang === 'hi' ? 'लिखित प्रतिक्रिया (वैकल्पिक)' : 'Written Feedback (Optional)'}
            </label>
            <textarea
              id="fb-comment"
              rows={4}
              maxLength={1000}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (fieldErrors.comment) setFieldErrors((prev) => ({ ...prev, comment: '' }));
              }}
              placeholder={
                lang === 'hi'
                  ? 'हमें बताएं कि क्या अच्छा रहा या हम क्या बेहतर कर सकते हैं…'
                  : 'Tell us what went well or how we can improve…'
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-[#10243A] focus:border-[#EA580C] focus:outline-none focus:ring-2 focus:ring-[#EA580C]/20"
            />
            {fieldErrors.comment && (
              <p className="text-xs font-medium text-red-600" role="alert">
                {fieldErrors.comment}
              </p>
            )}
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 cursor-pointer">
            <input
              type="checkbox"
              checked={publicConsent}
              onChange={(e) => setPublicConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#EA580C] focus:ring-[#EA580C]"
            />
            <span className="text-xs sm:text-sm text-[#10243A] leading-relaxed">
              {lang === 'hi'
                ? 'मैं श्री राम मोटर्स को मेरी समीक्षा (केवल मेरा पहला नाम और कार मॉडल, बिना फ़ोन या गाड़ी नंबर के) अपनी वेबसाइट पर प्रदर्शित करने की अनुमति देता/देती हूँ।'
                : 'I allow Shree Ram Motors to feature my review on their website (only my first name and car model are shown — never my phone or registration number).'}
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white font-bold text-sm min-h-[48px] px-6 transition-colors"
          >
            {submitting
              ? lang === 'hi'
                ? 'सबमिट हो रहा है…'
                : 'Submitting…'
              : lang === 'hi'
                ? 'फ़ीडबैक सबमिट करें'
                : 'Submit Feedback'}
          </button>
        </form>
      </div>
    </section>
  );
}
