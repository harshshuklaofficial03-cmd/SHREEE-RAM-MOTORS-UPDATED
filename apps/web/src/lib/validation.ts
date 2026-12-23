import type * as React from 'react';
import { NextResponse } from 'next/server';
import type { FieldValidationResult } from '@srm/validation';

export * from '@srm/validation';

export function collectFieldError(
  errors: Record<string, string>,
  field: string,
  result: FieldValidationResult<unknown>,
): void {
  if (!result.valid && result.error) {
    errors[field] = result.error;
  }
}

export function apiValidationError(
  fields: Record<string, string>,
  fallbackMessage = 'Please check the highlighted fields and try again.',
) {
  const firstMessage = Object.values(fields).find(Boolean) || fallbackMessage;
  return NextResponse.json(
    {
      success: false,
      data: null,
      error: {
        code: 'VALIDATION_FAILED',
        message: firstMessage,
        fields,
      },
    },
    { status: 400 },
  );
}

/**
 * Focuses the first invalid element matching ordered field keys for keyboard and screen-reader usability.
 */
export function focusFirstInvalidElement(
  errors: Record<string, string>,
  refsByField: Record<string, React.RefObject<HTMLElement | null> | string>,
): void {
  for (const [key, target] of Object.entries(refsByField)) {
    if (!errors[key]) continue;
    if (typeof target === 'string') {
      const el = document.getElementById(target);
      el?.focus();
    } else {
      target.current?.focus();
    }
    break;
  }
}
