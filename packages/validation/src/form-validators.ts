export type ValidationLang = 'en' | 'hi';

export interface BilingualMessage {
  en: string;
  hi: string;
}

export interface FieldValidationResult<T = string> {
  valid: boolean;
  value: T;
  error?: string;
}

export function pickValidationMessage(
  msg: BilingualMessage,
  lang: ValidationLang = 'en',
): string {
  return lang === 'hi' ? msg.hi : msg.en;
}

const STANDARD_INDIAN_REG_REGEX = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/;
const BH_SERIES_REG_REGEX = /^\d{2}BH\d{4}[A-Z]{1,2}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/**
 * Counts Unicode letters (supports English Latin, Hindi Devanagari, and other scripts).
 */
export function countLetters(value: string): number {
  const matches = value.match(/\p{L}/gu);
  return matches ? matches.length : 0;
}

/**
 * True when the non-whitespace characters are purely numeric / numeric punctuation.
 */
export function isNumericOnlyText(value: string): boolean {
  const stripped = value.replace(/[\s.,\-_/+#()]+/g, '');
  return stripped.length > 0 && /^\d+$/.test(stripped);
}

/**
 * Returns today's YYYY-MM-DD date in IST (Asia/Kolkata).
 */
export function getTodayIstDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(now);
}

/**
 * Validates Indian 10-digit mobile numbers starting with 6–9.
 * Accepts plain 10 digits or +91 / 91 / 0 prefixes with spaces or hyphens.
 */
export function validateIndianMobile(
  raw: unknown,
  opts: {
    required?: boolean;
    allowLast4?: boolean;
    lang?: ValidationLang;
    labelEn?: string;
    labelHi?: string;
  } = {},
): FieldValidationResult<string> {
  const {
    required = true,
    allowLast4 = false,
    lang = 'en',
    labelEn = 'mobile number',
    labelHi = 'मोबाइल नंबर',
  } = opts;

  const trimmed = typeof raw === 'string' ? raw.trim() : typeof raw === 'number' ? String(raw) : '';
  if (!trimmed) {
    if (!required) return { valid: true, value: '' };
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: `Please enter a valid 10-digit Indian ${labelEn}.`,
          hi: `कृपया सही 10 अंकों का भारतीय ${labelHi} दर्ज करें।`,
        },
        lang,
      ),
    };
  }

  if (!/^[\d\s+\-()]+$/.test(trimmed)) {
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: `Enter digits only for the ${labelEn} (starting with 6–9).`,
          hi: `${labelHi} में केवल अंक दर्ज करें (6–9 से शुरू होने वाले 10 अंक)।`,
        },
        lang,
      ),
    };
  }

  const digits = trimmed.replace(/\D/g, '');

  if (allowLast4 && digits.length === 4) {
    return { valid: true, value: digits };
  }

  let clean10 = '';
  if (digits.length === 10) {
    clean10 = digits;
  } else if (digits.length === 11 && digits.startsWith('0')) {
    clean10 = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    clean10 = digits.slice(2);
  }

  if (!/^[6-9]\d{9}$/.test(clean10)) {
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: `Enter a valid 10-digit Indian ${labelEn} starting with 6, 7, 8, or 9.`,
          hi: `कृपया 6, 7, 8 या 9 से शुरू होने वाला सही 10 अंकों का ${labelHi} दर्ज करें।`,
        },
        lang,
      ),
    };
  }

  return { valid: true, value: clean10 };
}

/**
 * Validates human, supplier, vendor, or organization names.
 * Rejects whitespace-only inputs, numeric-only entries (e.g. "12345"), and symbol-only strings.
 */
export function validateMeaningfulName(
  raw: unknown,
  opts: {
    labelEn?: string;
    labelHi?: string;
    required?: boolean;
    minLen?: number;
    maxLen?: number;
    minLetters?: number;
    lang?: ValidationLang;
  } = {},
): FieldValidationResult<string> {
  const {
    labelEn = 'Name',
    labelHi = 'नाम',
    required = true,
    minLen = 2,
    maxLen = 100,
    minLetters = 2,
    lang = 'en',
  } = opts;

  const trimmed = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (!trimmed) {
    if (!required) return { valid: true, value: '' };
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: `${labelEn} is required.`,
          hi: `कृपया ${labelHi} दर्ज करें।`,
        },
        lang,
      ),
    };
  }

  if (trimmed.length < minLen || trimmed.length > maxLen) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: `${labelEn} must be between ${minLen} and ${maxLen} characters.`,
          hi: `${labelHi} ${minLen} से ${maxLen} अक्षरों के बीच होना चाहिए।`,
        },
        lang,
      ),
    };
  }

  if (isNumericOnlyText(trimmed) || countLetters(trimmed) < minLetters) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: `${labelEn} cannot be numbers or symbols only — enter a meaningful name.`,
          hi: `${labelHi} केवल अंक या चिह्न नहीं हो सकता — कृपया सही नाम लिखें।`,
        },
        lang,
      ),
    };
  }

  return { valid: true, value: trimmed };
}

/**
 * Validates meaningful descriptive labels (vehicle models like "i20", part descriptions, titles, addresses).
 * Rejects whitespace-only inputs and numeric-only values while permitting alphanumeric model names.
 */
export function validateMeaningfulText(
  raw: unknown,
  opts: {
    labelEn: string;
    labelHi?: string;
    required?: boolean;
    minLen?: number;
    maxLen?: number;
    minLetters?: number;
    lang?: ValidationLang;
  },
): FieldValidationResult<string> {
  const {
    labelEn,
    labelHi = labelEn,
    required = true,
    minLen = 2,
    maxLen = 200,
    minLetters = 1,
    lang = 'en',
  } = opts;

  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    if (!required) return { valid: true, value: '' };
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: `${labelEn} is required.`,
          hi: `कृपया ${labelHi} दर्ज करें।`,
        },
        lang,
      ),
    };
  }

  if (trimmed.length < minLen || trimmed.length > maxLen) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: `${labelEn} must be between ${minLen} and ${maxLen} characters.`,
          hi: `${labelHi} ${minLen} से ${maxLen} अक्षरों के बीच होना चाहिए।`,
        },
        lang,
      ),
    };
  }

  if (isNumericOnlyText(trimmed) || countLetters(trimmed) < minLetters) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: `${labelEn} must include descriptive text (not numbers or symbols only).`,
          hi: `${labelHi} में सही विवरण लिखें (केवल अंक या चिह्न मान्य नहीं हैं)।`,
        },
        lang,
      ),
    };
  }

  return { valid: true, value: trimmed };
}

/**
 * Validates optional free-text notes (no numeric-only restriction beyond rejecting whitespace-only when required).
 */
export function validateOptionalNotes(
  raw: unknown,
  opts: {
    labelEn?: string;
    labelHi?: string;
    required?: boolean;
    minLen?: number;
    maxLen?: number;
    lang?: ValidationLang;
  } = {},
): FieldValidationResult<string> {
  const {
    labelEn = 'Notes',
    labelHi = 'विवरण',
    required = false,
    minLen = 0,
    maxLen = 500,
    lang = 'en',
  } = opts;

  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    if (!required) return { valid: true, value: '' };
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: `${labelEn} cannot be empty.`,
          hi: `${labelHi} खाली नहीं हो सकता।`,
        },
        lang,
      ),
    };
  }

  if (trimmed.length < minLen || trimmed.length > maxLen) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: `${labelEn} must be between ${minLen} and ${maxLen} characters.`,
          hi: `${labelHi} ${minLen} से ${maxLen} अक्षरों के बीच होना चाहिए।`,
        },
        lang,
      ),
    };
  }

  return { valid: true, value: trimmed };
}

/**
 * Validates Indian State/UT registration numbers (e.g. UP70AB1234, DL1CAA0001)
 * as well as Bharat Series plates (e.g. 22BH1234AA, 24 BH 0001 AB).
 */
export function validateVehicleRegistration(
  raw: unknown,
  opts: { required?: boolean; lang?: ValidationLang } = {},
): FieldValidationResult<string> {
  const { required = true, lang = 'en' } = opts;

  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    if (!required) return { valid: true, value: '' };
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: 'Please enter the vehicle registration number (e.g. UP 70 AB 1234 or 22 BH 1234 AA).',
          hi: 'कृपया गाड़ी का नंबर दर्ज करें (जैसे UP 70 AB 1234 या 22 BH 1234 AA)।',
        },
        lang,
      ),
    };
  }

  if (!/^[A-Za-z0-9\s-]+$/.test(trimmed)) {
    return {
      valid: false,
      value: trimmed.toUpperCase(),
      error: pickValidationMessage(
        {
          en: 'Registration number may contain only letters, numbers, spaces, or hyphens.',
          hi: 'गाड़ी नंबर में केवल अक्षर, अंक, स्पेस या हाइफ़न हो सकते हैं।',
        },
        lang,
      ),
    };
  }

  const compact = trimmed.replace(/[\s-]+/g, '').toUpperCase();
  const isStandard =
    compact.length >= 6 && compact.length <= 11 && STANDARD_INDIAN_REG_REGEX.test(compact);
  const isBhSeries = compact.length >= 9 && compact.length <= 10 && BH_SERIES_REG_REGEX.test(compact);

  if (!isStandard && !isBhSeries) {
    return {
      valid: false,
      value: compact,
      error: pickValidationMessage(
        {
          en: 'Enter a valid Indian registration number (e.g. UP70AB1234) or BH series (e.g. 22BH1234AA).',
          hi: 'सही भारतीय गाड़ी नंबर (जैसे UP70AB1234) या BH सीरीज़ (जैसे 22BH1234AA) दर्ज करें।',
        },
        lang,
      ),
    };
  }

  return { valid: true, value: compact };
}

/**
 * Validates email format. When optional and blank, passes with empty string.
 */
export function validateEmailAddress(
  raw: unknown,
  opts: { required?: boolean; maxLen?: number; lang?: ValidationLang } = {},
): FieldValidationResult<string> {
  const { required = true, maxLen = 254, lang = 'en' } = opts;

  const trimmed = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!trimmed) {
    if (!required) return { valid: true, value: '' };
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: 'Please enter an email address.',
          hi: 'कृपया ईमेल पता दर्ज करें।',
        },
        lang,
      ),
    };
  }

  if (trimmed.length > maxLen || !EMAIL_REGEX.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: 'Enter a valid email address (e.g. name@example.com).',
          hi: 'कृपया सही ईमेल पता दर्ज करें (जैसे name@example.com)।',
        },
        lang,
      ),
    };
  }

  return { valid: true, value: trimmed };
}

/**
 * Validates strict YYYY-MM-DD calendar date (rejects impossible dates like 2026-02-30).
 */
export function validateIsoCalendarDate(
  raw: unknown,
  opts: {
    labelEn?: string;
    labelHi?: string;
    required?: boolean;
    lang?: ValidationLang;
  } = {},
): FieldValidationResult<string> {
  const {
    labelEn = 'Date',
    labelHi = 'तारीख',
    required = true,
    lang = 'en',
  } = opts;

  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    if (!required) return { valid: true, value: '' };
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: `Please select a valid ${labelEn.toLowerCase()}.`,
          hi: `कृपया सही ${labelHi} चुनें।`,
        },
        lang,
      ),
    };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: `${labelEn} must be in YYYY-MM-DD format.`,
          hi: `${labelHi} YYYY-MM-DD प्रारूप में होनी चाहिए।`,
        },
        lang,
      ),
    };
  }

  const [yStr, mStr, dStr] = trimmed.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: `Enter a valid calendar date for ${labelEn.toLowerCase()}.`,
          hi: `कृपया ${labelHi} के लिए सही कैलेंडर तारीख चुनें।`,
        },
        lang,
      ),
    };
  }

  return { valid: true, value: trimmed };
}

/**
 * Validates booking dates against IST calendar, past dates, max horizon, and optional Friday closure.
 */
export function validateBookingDate(
  raw: unknown,
  opts: {
    allowPast?: boolean;
    rejectFriday?: boolean;
    maxFutureDays?: number;
    lang?: ValidationLang;
  } = {},
): FieldValidationResult<string> {
  const {
    allowPast = false,
    rejectFriday = false,
    maxFutureDays = 180,
    lang = 'en',
  } = opts;

  const base = validateIsoCalendarDate(raw, {
    labelEn: 'Preferred date',
    labelHi: 'पसंदीदा तारीख',
    required: true,
    lang,
  });
  if (!base.valid) return base;

  const todayIst = getTodayIstDate();
  if (!allowPast && base.value < todayIst) {
    return {
      valid: false,
      value: base.value,
      error: pickValidationMessage(
        {
          en: 'Booking date cannot be in the past. Please choose today or a future date.',
          hi: 'बुकिंग की तारीख बीती हुई नहीं हो सकती। कृपया आज या आने वाली तारीख चुनें।',
        },
        lang,
      ),
    };
  }

  if (maxFutureDays > 0) {
    const todayMs = new Date(`${todayIst}T12:00:00+05:30`).getTime();
    const chosenMs = new Date(`${base.value}T12:00:00+05:30`).getTime();
    const diffDays = Math.round((chosenMs - todayMs) / 86_400_000);
    if (diffDays > maxFutureDays) {
      return {
        valid: false,
        value: base.value,
        error: pickValidationMessage(
          {
            en: `Please choose a date within the next ${maxFutureDays} days.`,
            hi: `कृपया अगले ${maxFutureDays} दिनों के भीतर की तारीख चुनें।`,
          },
          lang,
        ),
      };
    }
  }

  if (rejectFriday) {
    const checkDate = new Date(`${base.value}T12:00:00+05:30`);
    if (checkDate.getUTCDay() === 5) {
      return {
        valid: false,
        value: base.value,
        error: pickValidationMessage(
          {
            en: 'Shree Ram Motors is closed for online bookings on Fridays. Please pick another date.',
            hi: 'शुक्रवार को ऑनलाइन बुकिंग बंद रहती है। कृपया कोई अन्य तारीख चुनें।',
          },
          lang,
        ),
      };
    }
  }

  return base;
}

/**
 * Validates integer values (quantities, vehicle year, odometer readings, reorder levels).
 */
export function validateIntegerInput(
  raw: unknown,
  opts: {
    labelEn: string;
    labelHi?: string;
    min?: number;
    max?: number;
    required?: boolean;
    lang?: ValidationLang;
  },
): FieldValidationResult<number> {
  const {
    labelEn,
    labelHi = labelEn,
    min = 0,
    max = Number.MAX_SAFE_INTEGER,
    required = true,
    lang = 'en',
  } = opts;

  const str = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  if (!str) {
    if (!required) return { valid: true, value: 0 };
    return {
      valid: false,
      value: NaN,
      error: pickValidationMessage(
        {
          en: `${labelEn} is required.`,
          hi: `कृपया ${labelHi} दर्ज करें।`,
        },
        lang,
      ),
    };
  }

  const num = Number(str);
  if (!Number.isFinite(num) || !Number.isSafeInteger(num)) {
    return {
      valid: false,
      value: NaN,
      error: pickValidationMessage(
        {
          en: `${labelEn} must be a whole number.`,
          hi: `${labelHi} एक पूर्ण संख्या होनी चाहिए।`,
        },
        lang,
      ),
    };
  }

  if (num < min || num > max) {
    return {
      valid: false,
      value: num,
      error: pickValidationMessage(
        {
          en: `${labelEn} must be between ${min} and ${max}.`,
          hi: `${labelHi} ${min} से ${max} के बीच होना चाहिए।`,
        },
        lang,
      ),
    };
  }

  return { valid: true, value: num };
}

/**
 * Validates currency amounts entered in Rupees (up to 2 decimal places) and returns integer paise.
 */
export function validateMoneyRupees(
  raw: unknown,
  opts: {
    labelEn: string;
    labelHi?: string;
    minRupees?: number;
    maxRupees?: number;
    allowZero?: boolean;
    required?: boolean;
    lang?: ValidationLang;
  },
): FieldValidationResult<number> {
  const {
    labelEn,
    labelHi = labelEn,
    minRupees = 0,
    maxRupees = 1_000_000,
    allowZero = false,
    required = true,
    lang = 'en',
  } = opts;

  const str = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  if (!str) {
    if (!required) return { valid: true, value: 0 };
    return {
      valid: false,
      value: NaN,
      error: pickValidationMessage(
        {
          en: `${labelEn} is required.`,
          hi: `कृपया ${labelHi} दर्ज करें।`,
        },
        lang,
      ),
    };
  }

  const num = Number(str);
  if (!Number.isFinite(num)) {
    return {
      valid: false,
      value: NaN,
      error: pickValidationMessage(
        {
          en: `Enter a valid amount for ${labelEn.toLowerCase()}.`,
          hi: `${labelHi} के लिए सही राशि दर्ज करें।`,
        },
        lang,
      ),
    };
  }

  if (num < 0 || (!allowZero && num <= 0)) {
    return {
      valid: false,
      value: NaN,
      error: pickValidationMessage(
        {
          en: allowZero
            ? `${labelEn} cannot be negative.`
            : `${labelEn} must be greater than ₹0.`,
          hi: allowZero
            ? `${labelHi} ऋणात्मक नहीं हो सकता।`
            : `${labelHi} ₹0 से अधिक होना चाहिए।`,
        },
        lang,
      ),
    };
  }

  if (num < minRupees || num > maxRupees) {
    return {
      valid: false,
      value: NaN,
      error: pickValidationMessage(
        {
          en: `${labelEn} must be between ₹${minRupees} and ₹${maxRupees}.`,
          hi: `${labelHi} ₹${minRupees} और ₹${maxRupees} के बीच होना चाहिए।`,
        },
        lang,
      ),
    };
  }

  const paise = Math.round(num * 100);
  if (Math.abs(paise / 100 - num) > 0.0001) {
    return {
      valid: false,
      value: NaN,
      error: pickValidationMessage(
        {
          en: `${labelEn} can have at most 2 decimal places.`,
          hi: `${labelHi} में दशमलव के बाद अधिकतम 2 अंक हो सकते हैं।`,
        },
        lang,
      ),
    };
  }

  return { valid: true, value: paise };
}

/**
 * Validates optional decimal working hours (> 0 and <= max).
 */
export function validateHoursInput(
  raw: unknown,
  opts: { required?: boolean; max?: number; lang?: ValidationLang } = {},
): FieldValidationResult<number | undefined> {
  const { required = false, max = 999, lang = 'en' } = opts;

  const str = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  if (!str) {
    if (!required) return { valid: true, value: undefined };
    return {
      valid: false,
      value: undefined,
      error: pickValidationMessage(
        {
          en: 'Working hours are required.',
          hi: 'कृपया कार्य के घंटे दर्ज करें।',
        },
        lang,
      ),
    };
  }

  const num = Number(str);
  if (!Number.isFinite(num) || num <= 0 || num > max) {
    return {
      valid: false,
      value: undefined,
      error: pickValidationMessage(
        {
          en: `Enter valid working hours greater than 0 and up to ${max}, or leave blank.`,
          hi: `0 से अधिक और ${max} तक सही घंटे दर्ज करें, या खाली छोड़ें।`,
        },
        lang,
      ),
    };
  }

  return { valid: true, value: num };
}

/**
 * Validates 15-character Indian GSTIN format.
 */
export function validateGstinFormat(
  raw: unknown,
  opts: { required?: boolean; lang?: ValidationLang } = {},
): FieldValidationResult<string> {
  const { required = false, lang = 'en' } = opts;
  const trimmed = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (!trimmed) {
    if (!required) return { valid: true, value: '' };
    return {
      valid: false,
      value: '',
      error: pickValidationMessage(
        {
          en: 'Enter a valid 15-character GSTIN.',
          hi: 'कृपया सही 15-अक्षरों का GSTIN दर्ज करें।',
        },
        lang,
      ),
    };
  }

  if (!GSTIN_REGEX.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: 'Enter a valid 15-character Indian GSTIN (e.g. 09ABCDE1234F1Z5).',
          hi: 'सही 15-अक्षरों का भारतीय GSTIN दर्ज करें (जैसे 09ABCDE1234F1Z5)।',
        },
        lang,
      ),
    };
  }

  return { valid: true, value: trimmed };
}

/**
 * Validates discount paise against non-negative bounds, subtotal cap (100%), and optional role policy.
 */
export function validateDiscountPaise(
  discountPaise: number,
  subtotalPaise: number,
  opts: {
    role?: 'OWNER' | 'SUPERVISOR';
    maxPercent?: number;
    maxPaise?: number;
    lang?: ValidationLang;
  } = {},
): FieldValidationResult<number> {
  const { role = 'OWNER', maxPercent, maxPaise, lang = 'en' } = opts;

  if (!Number.isSafeInteger(discountPaise) || discountPaise < 0) {
    return {
      valid: false,
      value: NaN,
      error: pickValidationMessage(
        {
          en: 'Discount cannot be negative.',
          hi: 'छूट ऋणात्मक नहीं हो सकती।',
        },
        lang,
      ),
    };
  }

  if (subtotalPaise >= 0 && discountPaise > subtotalPaise) {
    return {
      valid: false,
      value: discountPaise,
      error: pickValidationMessage(
        {
          en: `Discount cannot exceed the subtotal (₹${(subtotalPaise / 100).toFixed(2)}).`,
          hi: `छूट कुल राशि (₹${(subtotalPaise / 100).toFixed(2)}) से अधिक नहीं हो सकती।`,
        },
        lang,
      ),
    };
  }

  if (role === 'SUPERVISOR' && subtotalPaise > 0) {
    const pctExceeded =
      typeof maxPercent === 'number' &&
      maxPercent >= 0 &&
      (discountPaise * 100) / subtotalPaise > maxPercent;
    const flatExceeded = typeof maxPaise === 'number' && maxPaise >= 0 && discountPaise > maxPaise;
    if (pctExceeded || flatExceeded) {
      return {
        valid: false,
        value: discountPaise,
        error: pickValidationMessage(
          {
            en: `Discount exceeds Supervisor cap (${maxPercent ?? 0}% / ₹${Math.round((maxPaise ?? 0) / 100)}). Ask Admin to approve.`,
            hi: 'यह छूट सुपरवाइज़र सीमा से अधिक है। कृपया एडमिन से अनुमोदन लें।',
          },
          lang,
        ),
      };
    }
  }

  return { valid: true, value: discountPaise };
}

/**
 * Validates a 1-5 star integer rating.
 */
export function validateStarRating(
  raw: unknown,
  opts: { labelEn?: string; labelHi?: string; lang?: ValidationLang } = {},
): FieldValidationResult<number> {
  const { labelEn = 'Rating', labelHi = 'रेटिंग', lang = 'en' } = opts;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw.trim()) : NaN;
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    return {
      valid: false,
      value: NaN,
      error: pickValidationMessage(
        {
          en: `${labelEn} must be between 1 and 5 stars.`,
          hi: `${labelHi} 1 से 5 स्टार के बीच होनी चाहिए।`,
        },
        lang,
      ),
    };
  }
  return { valid: true, value: num };
}

/**
 * Validates an optional configurable Google Review HTTPS URL.
 */
export function validateGoogleReviewUrl(
  raw: unknown,
  opts: { lang?: ValidationLang } = {},
): FieldValidationResult<string> {
  const { lang = 'en' } = opts;
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return { valid: true, value: '' };
  if (trimmed.length > 500) {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: 'Google Review link must be 500 characters or fewer.',
          hi: 'गूगल रिव्यू लिंक 500 अक्षरों से अधिक नहीं हो सकता।',
        },
        lang,
      ),
    };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        value: trimmed,
        error: pickValidationMessage(
          {
            en: 'Google Review link must start with https://.',
            hi: 'गूगल रिव्यू लिंक https:// से शुरू होना चाहिए।',
          },
          lang,
        ),
      };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return {
      valid: false,
      value: trimmed,
      error: pickValidationMessage(
        {
          en: 'Enter a valid https:// Google Review URL.',
          hi: 'सही https:// गूगल रिव्यू URL दर्ज करें।',
        },
        lang,
      ),
    };
  }
}
