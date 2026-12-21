import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  href?: string;
  external?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      href,
      external = false,
      children,
      disabled,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer whitespace-nowrap';

    const variants = {
      primary: 'bg-[#0F172A] text-white hover:bg-[#1E293B] active:bg-[#0B1120] shadow-sm',
      secondary: 'bg-[#F1F5F9] text-[#111827] hover:bg-[#E2E8F0] active:bg-[#CBD5E1]',
      accent: 'bg-[#EA580C] text-white hover:bg-[#C2410C] active:bg-[#9A3412] shadow-sm font-semibold',
      outline:
        'border border-[#E2E8F0] bg-white text-[#111827] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]',
      ghost: 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#111827]',
      danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B] shadow-sm',
    };

    const sizes = {
      sm: 'text-xs px-3 min-h-[36px] gap-1.5',
      md: 'text-sm px-4 min-h-[42px] gap-2',
      lg: 'text-sm px-5 min-h-[46px] gap-2',
    };

    const combinedClassName = cn(baseStyles, variants[variant], sizes[size], className);

    if (href) {
      if (external) {
        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={combinedClassName}
            {...(props as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
          >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
            {children}
          </a>
        );
      }
      return (
        <Link
          href={href}
          prefetch={true}
          className={combinedClassName}
          {...(props as Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>)}
        >
          {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
          {children}
        </Link>
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={combinedClassName}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
