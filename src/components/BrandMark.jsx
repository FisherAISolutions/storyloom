import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function BrandMark({ compact = false, inverse = false, className }) {
  return <Link to="/" aria-label="Immagined home" className={cn('group inline-flex items-center gap-2.5', className)}>
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-950 text-white shadow-lg shadow-violet-950/20">
      <span className="font-display text-xl font-black italic">i</span><Sparkles className="absolute right-0.5 top-0.5 h-3 w-3 text-violet-100" />
    </span>
    <span className="leading-none">
      <span className={cn('block whitespace-nowrap font-display text-xl font-bold tracking-[-.045em]', inverse ? 'text-white' : 'text-[#111936]')}>immagined<span className="text-violet-500">.</span></span>
      {!compact && <span className={cn('mt-1 block whitespace-nowrap text-[9px] font-semibold uppercase tracking-[.2em]', inverse ? 'text-violet-200' : 'text-violet-700')}>MyStorybook AI studio</span>}
    </span>
  </Link>;
}
