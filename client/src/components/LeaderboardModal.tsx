import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { GiCrossMark, GiCrown, GiFlame, GiMedal, GiPodium } from "react-icons/gi";
import { ApiError } from "../api/client";
import { useLeaderboard } from "../api/hooks";
import type { LeaderboardEntry } from "../api/types";
import { sfx } from "../lib/sfx";
import { Quill } from "./Quill";
import { LevelMedallion } from "./Seal";

const PODIUM_BADGES: Record<number, { bg: string; Icon: typeof GiCrown }> = {
  1: {
    bg: "bg-gradient-to-b from-[#f7dc88] to-gilt-deep text-night ring-1 ring-ink/50 shadow-[0_2px_10px_rgba(226,179,64,0.55)]",
    Icon: GiCrown,
  },
  2: {
    bg: "bg-gradient-to-b from-[#eef2f7] to-[#9ba7ba] text-night ring-1 ring-ink/40 shadow-[0_2px_8px_rgba(155,167,186,0.45)]",
    Icon: GiMedal,
  },
  3: {
    bg: "bg-gradient-to-b from-[#e8b68c] to-[#a96534] text-night ring-1 ring-ink/40 shadow-[0_2px_8px_rgba(169,101,52,0.45)]",
    Icon: GiMedal,
  },
};

function RankBadge({ rank }: { rank: number }) {
  const badge = PODIUM_BADGES[rank];
  if (badge) {
    const { bg, Icon } = badge;
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${bg}`}
        aria-label={`Rank ${rank}`}
      >
        <Icon size={14} aria-hidden />
        <span className="pixel">#{rank}</span>
      </span>
    );
  }
  return <span className="pixel inline-block px-1.5 text-sm text-ink-soft">#{rank}</span>;
}

function LeaderboardRow({ entry, index }: { entry: LeaderboardEntry; index: number }) {
  const me = entry.isCurrentUser;
  return (
    <motion.tr
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.02, 0.35), duration: 0.2 }}
      aria-current={me ? "true" : undefined}
      className={
        me
          ? "border-y border-gilt/70 bg-gilt/20 font-semibold shadow-[inset_3px_0_0_var(--color-wax)] dark:bg-gilt/15 dark:shadow-[inset_3px_0_0_var(--color-gilt)]"
          : "border-b border-ink/10 transition-colors hover:bg-ink/[0.04] dark:border-white/10 dark:hover:bg-white/[0.04]"
      }
    >
      <td className="py-2.5 pl-3 pr-2 whitespace-nowrap">
        <RankBadge rank={entry.rank} />
      </td>
      <td className="max-w-[11rem] px-2 py-2.5 sm:max-w-none">
        <div className="flex items-center gap-2">
          <span className={`truncate font-serif text-[15px] ${me ? "font-bold text-ink" : "text-ink"}`}>
            {entry.name}
          </span>
          {me && (
            <span className="pixel shrink-0 rounded-full bg-wax px-2 py-0.5 text-[10px] uppercase tracking-wider text-moon-light dark:bg-gilt dark:text-night">
              You
            </span>
          )}
        </div>
      </td>
      <td className="px-2 py-2.5 whitespace-nowrap">
        <div className="inline-flex items-center gap-1.5">
          <LevelMedallion level={entry.level} size={26} />
          <span className="pixel text-xs text-ink-soft">Lv.{entry.level}</span>
        </div>
      </td>
      <td className="px-2 py-2.5 whitespace-nowrap">
        <div className="inline-flex items-center gap-1" title={`${entry.dailyStreak} day streak`}>
          <GiFlame
            size={17}
            className={entry.dailyStreak > 0 ? "text-[#E07A2E]" : "text-ink/25"}
            aria-hidden
          />
          <span className="pixel text-xs text-ink">{entry.dailyStreak}d</span>
        </div>
      </td>
      <td className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">
        <span className="pixel text-sm font-bold text-ink">{entry.xp.toLocaleString()}</span>
        <span className="pixel ml-1 text-[11px] text-ink-soft">XP</span>
      </td>
    </motion.tr>
  );
}

/** Modal displaying the RPG leaderboard table fetched from GET /api/leaderboard. */
export function LeaderboardModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, error, isLoading, refetch } = useLeaderboard(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        sfx.tap();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const inTopList = data ? data.leaderboard.some((e) => e.isCurrentUser) : false;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-night/70 p-3 backdrop-blur-xs sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => { sfx.tap(); onClose(); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="leaderboard-title"
        >
          <motion.section
            className="vellum-card ink-frame relative flex max-h-[88vh] w-full max-w-2xl flex-col rounded-sm p-5 sm:p-7"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-4 border-b border-ink/15 pb-4 dark:border-white/15">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#f4d27a] to-gilt-deep text-night ring-2 ring-ink shadow-[0_3px_0_#1e2340]">
                  <GiPodium size={24} aria-hidden />
                </span>
                <div>
                  <h2 id="leaderboard-title" className="font-display text-2xl font-black text-ink sm:text-3xl">
                    Leaderboard
                  </h2>
                  <p className="font-serif text-sm italic text-ink-soft">
                    Top scholars in the realm by Total XP
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost p-2! text-ink-soft hover:text-ink"
                onClick={() => { sfx.tap(); onClose(); }}
                aria-label="Close leaderboard"
                autoFocus
              >
                <GiCrossMark size={20} aria-hidden />
              </button>
            </header>

            <div className="scrollbar-thin mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
              {error ? (
                <div className="py-12 text-center">
                  <p className="font-serif text-lg text-wax">
                    {error instanceof ApiError ? error.message : "Couldn't load the leaderboard."}
                  </p>
                  <button type="button" className="btn-ink mt-4" onClick={() => void refetch()}>
                    Try again
                  </button>
                </div>
              ) : isLoading || !data ? (
                <div className="py-8">
                  <Quill label="Inscribing the rankings" />
                </div>
              ) : data.leaderboard.length === 0 ? (
                <p className="py-12 text-center font-serif italic text-ink-soft">
                  No scholars have earned XP yet. Complete a battle to claim #1!
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b-2 border-ink/25 font-serif text-xs uppercase tracking-wider text-ink-soft dark:border-white/20">
                        <th scope="col" className="py-2 pl-3 pr-2">Rank</th>
                        <th scope="col" className="px-2 py-2">Student Name</th>
                        <th scope="col" className="px-2 py-2">Level</th>
                        <th scope="col" className="px-2 py-2">Streak</th>
                        <th scope="col" className="py-2 pl-2 pr-3 text-right">Total XP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.leaderboard.map((entry, idx) => (
                        <LeaderboardRow key={`${entry.rank}-${entry.name}`} entry={entry} index={idx} />
                      ))}
                      {!inTopList && data.currentUser && (
                        <>
                          <tr>
                            <td colSpan={5} className="px-3 py-2 text-center font-serif text-xs italic text-ink-soft">
                              ··· Your standing outside top {data.leaderboard.length} ···
                            </td>
                          </tr>
                          <LeaderboardRow entry={data.currentUser} index={data.leaderboard.length} />
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
