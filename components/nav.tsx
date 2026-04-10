'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import {
  Inbox,
  BookOpen,
  FileText,
  MessageSquare,
  Rss,
  Radio,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { OllamaStatus } from './ollama-status';

const NAV_ITEMS = [
  { href: '/inbox',   label: 'Inbox',   icon: Inbox,         key: 'i', hint: 'I' },
  { href: '/library', label: 'Library', icon: BookOpen,       key: 'l', hint: 'L' },
  { href: '/digest',  label: 'Digest',  icon: FileText,       key: 'd', hint: 'D' },
  { href: '/ask',     label: 'Ask',     icon: MessageSquare,  key: 'a', hint: 'A' },
  { href: '/sources', label: 'Sources', icon: Rss,            key: 's', hint: 'S' },
];

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();

  // Keyboard navigation shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Skip when focus is inside an input/textarea/contenteditable
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;

      const item = NAV_ITEMS.find((n) => n.key === e.key.toLowerCase());
      if (item) {
        e.preventDefault();
        router.push(item.href);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  return (
    <nav className="flex flex-col w-52 shrink-0 border-r border-zinc-800 bg-zinc-950 h-screen sticky top-0">
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-4 border-b border-zinc-800">
        <Radio className="h-4 w-4 text-blue-400 shrink-0" />
        <span className="font-semibold text-sm tracking-tight text-zinc-100">
          Signal Desk
        </span>
      </div>

      {/* Nav links */}
      <ul className="flex flex-col gap-0.5 p-2 flex-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon, hint }) => {
          const active = pathname === href || (href !== '/' && pathname.startsWith(href));
          return (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded text-sm transition-colors group',
                  active
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{label}</span>
                <kbd
                  className={cn(
                    'text-[10px] px-1 py-0.5 rounded border font-mono leading-none',
                    active
                      ? 'border-zinc-600 text-zinc-400 bg-zinc-900'
                      : 'border-zinc-800 text-zinc-600 group-hover:border-zinc-700 group-hover:text-zinc-500'
                  )}
                >
                  {hint}
                </kbd>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Ollama status at bottom */}
      <div className="p-3 border-t border-zinc-800">
        <OllamaStatus />
      </div>
    </nav>
  );
}
