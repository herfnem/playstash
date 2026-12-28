import {
  ArrowDown,
  CheckCircle,
  Clock,
  DotsThree,
  LockSimple,
  Play,
  Plus,
} from '@phosphor-icons/react';
import { Button } from '../../components/ui';

function EmptyArt() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[420px] px-1 sm:max-w-[500px] xl:max-w-none">
      <div className="relative aspect-square w-full">
        <div className="bg-dots absolute inset-[7%] rounded-full opacity-80 [mask-image:radial-gradient(circle,black_30%,transparent_72%)]" />

        <div className="absolute left-[-5%] top-[19%] h-[46%] w-[47%] -rotate-[11deg] rounded-[28px] border border-black/10 bg-[#f4cf6e] p-4 text-[#2a1d04] shadow-card sm:p-5">
          <span className="eyebrow text-[#4b3608]">Vol. 02</span>
          <div className="absolute bottom-4 left-4 sm:bottom-5 sm:left-5">
            <p className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-extrabold leading-none tracking-[-0.05em]">12</p>
            <p className="mt-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#4b3608]/75">videos</p>
          </div>
        </div>

        <div className="absolute bottom-[6%] right-[1%] h-[42%] w-[47%] rotate-[8deg] rounded-[24px] border border-black/10 bg-[#bed9f4] p-4 shadow-card sm:p-5">
          <div className="flex items-center justify-between text-[#12304f]">
            <span className="eyebrow">20 videos</span>
            <Clock size={16} weight="bold" />
          </div>
          <div className="mt-4 space-y-2">
            <div className="h-2 w-full rounded-full bg-[#12304f]/20" />
            <div className="h-2 w-4/5 rounded-full bg-[#12304f]/20" />
            <div className="h-2 w-3/5 rounded-full bg-[#12304f]/20" />
          </div>
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 sm:bottom-5 sm:left-5 sm:right-5">
            <span className="font-display text-[clamp(0.95rem,2vw,1.2rem)] font-bold tracking-[-0.035em] text-[#12304f]">Deep dives</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#12304f] text-[#f4efe5]">
              <Play size={13} weight="fill" />
            </span>
          </div>
        </div>

        <div className="absolute left-[14%] top-[11%] w-[68%] -rotate-[1.5deg] rounded-[30px] border border-black/10 bg-[#fffaf1] p-2.5 shadow-pop sm:p-3">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-[linear-gradient(135deg,#9863e6_0%,#4556de_52%,#23275c_100%)]">
            <div className="absolute -left-10 -top-10 size-44 rounded-full bg-white/20 blur-2xl" />
            <div className="absolute -bottom-14 -right-6 size-48 rounded-full bg-[#ff855e]/55 blur-2xl" />
            <div className="absolute left-3.5 top-3.5 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-white/95 backdrop-blur-sm sm:left-4 sm:top-4">
              Playlist 03
            </div>
            <div className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#fffaf1] text-[#1a1713] shadow-[0_14px_32px_rgba(0,0,0,0.32)] sm:size-20">
              <Play size={28} weight="fill" className="translate-x-0.5" />
            </div>
            <div className="absolute bottom-3.5 left-4 right-4 flex items-end gap-1.5 opacity-70 sm:bottom-4">
              {[10, 18, 12, 24, 16, 28, 14, 20, 11, 23, 15, 9].map((height, index) => (
                <span key={index} className="w-full rounded-full bg-white/80" style={{ height: `${height}px` }} />
              ))}
            </div>
          </div>
          <div className="flex items-end justify-between gap-3 px-1.5 pb-1 pt-3.5 text-[#1a1713] sm:px-2">
            <div className="min-w-0">
              <p className="truncate font-display text-[clamp(1.25rem,2.4vw,1.65rem)] font-bold leading-none tracking-[-0.04em]">Weekend queue</p>
              <p className="mt-1.5 text-[11px] font-medium text-[#6f6658]">18 videos · 1 hr 24 min</p>
            </div>
            <span className="mb-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-[#1a1713]/15 text-[#1a1713]">
              <DotsThree size={18} weight="bold" />
            </span>
          </div>
        </div>

        <div className="absolute right-[2%] top-[3%] rotate-[7deg] rounded-full border-2 border-[#1a1713] bg-[#c9ef7c] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#1a280b] shadow-[3px_3px_0_#1a1713] sm:px-3.5 sm:py-2 sm:text-[11px]">
          No login
        </div>

        <div className="absolute bottom-[2%] left-[0%] flex -rotate-[4deg] items-center gap-2.5 rounded-2xl border border-black/10 bg-[#fffaf1] px-3 py-2.5 text-[#1a1713] shadow-card sm:px-3.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#ff6a3d] text-[#fff9f0]">
            <LockSimple size={16} weight="bold" />
          </span>
          <div>
            <p className="text-[11px] font-bold leading-none sm:text-xs">Stored locally</p>
            <p className="mt-1 text-[10px] font-medium leading-none text-[#6f6658]">In this browser only</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function EmptyLibrary({ onCreate, onImport }: { onCreate: () => void; onImport: () => void }) {
  return (
    <section className="grid min-h-[calc(100dvh-8rem)] items-center gap-8 py-4 lg:py-10 xl:grid-cols-[1.05fr_0.95fr] xl:gap-12">
      <div className="animate-rise relative z-10 max-w-[640px]">
        <span className="eyebrow inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-ink-soft shadow-card">
          <LockSimple size={13} weight="bold" className="text-brand" />
          Local-first · No login
        </span>

        <h1 className="mt-6 font-display text-[clamp(2.75rem,7.2vw,4.9rem)] font-extrabold leading-[0.9] tracking-[-0.06em] text-ink">
          Keep the
          <br />
          good stuff.
          <span className="mt-1 block text-brand">Skip the feed.</span>
        </h1>

        <p className="mt-6 max-w-[34rem] text-[15px] leading-relaxed text-ink-soft sm:text-base">
          Playstash turns YouTube videos and playlists into tidy collections that live in your browser. Save anything. Rearrange
          everything. Sign in to nothing.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={onCreate}>
            <Plus size={18} weight="bold" />
            New playlist
          </Button>
          <Button size="lg" variant="secondary" onClick={onImport}>
            <ArrowDown size={17} weight="bold" />
            Import from YouTube
          </Button>
        </div>

        <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2.5 text-xs font-medium text-muted">
          <li className="inline-flex items-center gap-1.5">
            <CheckCircle size={15} weight="bold" className="text-ink-soft" />
            Import public playlists in one paste
          </li>
          <li className="inline-flex items-center gap-1.5">
            <CheckCircle size={15} weight="bold" className="text-ink-soft" />
            Stored in this browser only
          </li>
          <li className="inline-flex items-center gap-1.5">
            <CheckCircle size={15} weight="bold" className="text-ink-soft" />
            No YouTube account needed
          </li>
        </ul>
      </div>

      <div className="animate-rise [animation-delay:120ms]">
        <EmptyArt />
      </div>
    </section>
  );
}
