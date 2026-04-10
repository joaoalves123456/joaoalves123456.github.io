import * as React from 'react';
import { cn } from '@/lib/utils';

const categoryColors: Record<string, string> = {
  'AI Capability':  'bg-blue-900/50 text-blue-300 border-blue-700/50',
  'AI Safety':      'bg-purple-900/50 text-purple-300 border-purple-700/50',
  'Cybersecurity':  'bg-red-900/50 text-red-300 border-red-700/50',
  'Policy':         'bg-amber-900/50 text-amber-300 border-amber-700/50',
  'Economic':       'bg-green-900/50 text-green-300 border-green-700/50',
  'Other':          'bg-zinc-800 text-zinc-400 border-zinc-700',
};

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'category' | 'tag' | 'relevance';
  category?: string;
}

export function Badge({
  className,
  variant = 'tag',
  category,
  children,
  ...props
}: BadgeProps) {
  const colorClass =
    variant === 'category' && category
      ? categoryColors[category] ?? categoryColors['Other']
      : variant === 'tag'
      ? 'bg-zinc-800 text-zinc-400 border-zinc-700 hover:bg-zinc-700 hover:text-zinc-200'
      : 'bg-zinc-800 text-zinc-400 border-zinc-700';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-medium leading-none',
        colorClass,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

// Relevance dot indicator (1–5)
export function RelevanceDots({ value }: { value: number }) {
  const colors = ['', 'bg-zinc-600', 'bg-zinc-500', 'bg-yellow-500', 'bg-orange-500', 'bg-red-500'];
  const dotColor = colors[Math.min(5, Math.max(1, value))] || 'bg-zinc-600';

  return (
    <span className="inline-flex items-center gap-0.5" title={`Action relevance: ${value}/5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span
          key={i}
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            i < value ? dotColor : 'bg-zinc-800'
          )}
        />
      ))}
    </span>
  );
}
