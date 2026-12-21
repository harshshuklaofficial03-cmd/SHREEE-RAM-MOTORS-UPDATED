import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', error, ...props }, ref) => {
    const errorId = props.id ? `${props.id}-error` : undefined;
    return (
      <div className="w-full">
        <input
          type={type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error && errorId ? errorId : props['aria-describedby']}
          className={cn(
            'flex min-h-[42px] w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-base sm:text-sm text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus-visible:border-[#0F172A] focus-visible:ring-2 focus-visible:ring-[#0F172A]/15 disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:opacity-60 transition-colors duration-150',
            error && 'border-red-600 focus-visible:border-red-600 focus-visible:ring-red-500/15',
            className,
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <p id={errorId} className="mt-1.5 text-xs text-red-700 font-medium" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  },
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => {
    const errorId = props.id ? `${props.id}-error` : undefined;
    return (
      <div className="w-full">
        <textarea
          aria-invalid={error ? true : undefined}
          aria-describedby={error && errorId ? errorId : props['aria-describedby']}
          className={cn(
            'flex min-h-[96px] w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-base sm:text-sm text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus-visible:border-[#0F172A] focus-visible:ring-2 focus-visible:ring-[#0F172A]/15 disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:opacity-60 transition-colors duration-150',
            error && 'border-red-600 focus-visible:border-red-600 focus-visible:ring-red-500/15',
            className,
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <p id={errorId} className="mt-1.5 text-xs text-red-700 font-medium" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  },
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, children, ...props }, ref) => {
    const errorId = props.id ? `${props.id}-error` : undefined;
    return (
      <div className="w-full">
        <select
          aria-invalid={error ? true : undefined}
          aria-describedby={error && errorId ? errorId : props['aria-describedby']}
          className={cn(
            'flex min-h-[42px] w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-base sm:text-sm text-[#111827] focus:outline-none focus-visible:border-[#0F172A] focus-visible:ring-2 focus-visible:ring-[#0F172A]/15 disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:opacity-60 transition-colors duration-150',
            error && 'border-red-600 focus-visible:border-red-600 focus-visible:ring-red-500/15',
            className,
          )}
          ref={ref}
          {...props}
        >
          {children}
        </select>
        {error && (
          <p id={errorId} className="mt-1.5 text-xs text-red-700 font-medium" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  },
);
Select.displayName = 'Select';

export function Label({
  className,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        'block text-xs font-semibold text-[#1E293B] mb-1.5 tracking-tight',
        className,
      )}
      {...props}
    >
      {children}
    </label>
  );
}
