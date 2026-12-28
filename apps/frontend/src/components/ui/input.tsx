import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = 'text', ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-base text-slate-900 shadow-2xs transition-colors placeholder:text-slate-400 focus-visible:border-[#ea580c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c]/20 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-rose-500 sm:text-sm',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
