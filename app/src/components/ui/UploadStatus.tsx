import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, FileText, LoaderCircle } from 'lucide-react';
import { dur, ease, UPLOAD, UPLOAD_NAME_FADE_AT } from '../../lib/motion';
import { cn } from '../../lib/utils';

/**
 * What a file drop shows once a file is taken (Pietra 2): the file's icon comes in from the left, its name appears,
 * then at the end a fill crosses the box, the icon goes from a wait to a tick, and the box folds into a small
 * «Caricato» pill. Honest by construction: `progress` is a percentage only when the work really reports one (an upload's
 * progress events, `FileReader.onprogress`); without it nothing counts, the stage's `words` say what is happening
 * («Lettura…», «Citazioni trovate: 4»). The colours are the ink's (`inv`), never a green. Under reduced motion no fill,
 * no movement: fades and words. A polite live region says the stage; an error is `UploadError`'s, which is an alert.
 */
export interface UploadStatusProps {
  stage: 'working' | 'done';
  name: string;
  /** What is happening, in words; the live region reads it. */
  words: string;
  /** 0–100, only when it is real. Left out, no percentage is drawn and the file's icon does not travel. */
  progress?: number;
  doneLabel?: string;
  className?: string;
}

const CHIP = 40;

export function UploadStatus({ stage, name, words, progress, doneLabel = 'Caricato', className }: UploadStatusProps) {
  const still = useReducedMotion() ?? false;
  // work → fill → confirm → pill, once `stage` is done; each step waits its own time (`UPLOAD`). `reached` only moves
  // from a timer, and belongs to the stage it was set for, so a new stage starts again from the first step.
  const [reached, setReached] = useState<{ stage: string; n: number }>({ stage, n: 0 });
  useEffect(() => {
    if (stage !== 'done' || still) return;
    const at = [UPLOAD.fill, UPLOAD.fill + UPLOAD.confirm - UPLOAD.tick, UPLOAD.fill + UPLOAD.confirm];
    const timers = at.map((ms, i) => window.setTimeout(() => setReached({ stage, n: i + 1 }), ms));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [stage, still]);
  const n = reached.stage === stage ? reached.n : 0;
  const step: 'work' | 'fill' | 'confirm' | 'pill' = stage === 'working' ? 'work' : still || n >= 3 ? 'pill' : n === 0 ? 'fill' : 'confirm';
  const ticked = n >= 2;

  const track = useRef<HTMLDivElement>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  useLayoutEffect(() => {
    const el = track.current;
    if (el) setTrackWidth(el.clientWidth);
  }, [step]);

  const real = progress !== undefined;
  const percent = real ? Math.max(0, Math.min(100, Math.round(progress))) : 0;
  const nameShown = step === 'work' && !(real && percent >= UPLOAD_NAME_FADE_AT);
  const x = real ? (Math.max(trackWidth - CHIP, 0) * percent) / 100 : 0;
  const fade = { duration: still ? dur.pop : UPLOAD.name / 1000, ease: ease.out };

  return (
    <motion.div
      data-upload={stage}
      data-step={step}
      role="group"
      aria-label={name}
      initial={false}
      animate={{ height: step === 'pill' ? 44 : 144 }}
      transition={still ? { type: false } : { duration: UPLOAD.collapse / 1000, ease: ease.out }}
      className={cn('relative flex w-full items-center justify-center overflow-hidden rounded-lg', step === 'pill' ? 'bg-transparent' : 'border border-slate-300 bg-card dark:border-slate-700 dark:bg-slate-900', className)}
    >
      {/* Heard, not seen: one place the stage is read from. */}
      <span role="status" aria-live="polite" className="sr-only">
        {stage === 'done' ? `${doneLabel}: ${name}` : `${words}: ${name}`}
      </span>

      <AnimatePresence mode="wait" initial={false}>
        {step === 'pill' ? (
          <motion.span
            key="pill"
            data-upload-pill=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={fade}
            className="relative inline-flex min-h-11 items-center gap-2 rounded-full bg-inv px-5 font-sans text-sm font-medium text-inv-ink"
          >
            <Check size={16} strokeWidth={2.5} aria-hidden />
            {doneLabel}
            {!still && (
              // A few small dots of ink, once: the only party there is.
              <span aria-hidden data-upload-spark="" className="pointer-events-none absolute left-5 top-1/2">
                {[-70, -40, -10, 20, 50, 80].map((angle, i) => (
                  <motion.span
                    key={angle}
                    className="absolute size-1 rounded-full bg-primary-500 dark:bg-primary-400"
                    initial={{ opacity: 0.9, x: 0, y: 0 }}
                    animate={{ opacity: 0, x: Math.cos((angle * Math.PI) / 180) * (14 + (i % 3) * 5), y: Math.sin((angle * Math.PI) / 180) * (14 + (i % 3) * 5) - 14 }}
                    transition={{ duration: UPLOAD.spark / 1000, ease: ease.out }}
                  />
                ))}
              </span>
            )}
          </motion.span>
        ) : (
          <motion.div key="box" exit={{ opacity: 0 }} transition={{ duration: still ? dur.pop : dur.press }} className="relative flex size-full flex-col justify-center gap-2 px-6 py-5">
            {/* The fill crossing the box at 100 %: scale only, from the left. */}
            {step !== 'work' && !still && (
              <motion.span
                aria-hidden
                data-upload-fill=""
                className="absolute inset-0 origin-left bg-inv"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: UPLOAD.fill / 1000, ease: ease.inOut }}
              />
            )}
            <div className="relative flex h-5 items-end justify-between text-sm">
              <motion.span animate={{ opacity: nameShown ? 1 : 0 }} transition={fade} className="min-w-0 truncate font-sans font-medium text-slate-900 dark:text-slate-50" data-upload-name="">
                {name}
              </motion.span>
              {real && step === 'work' && (
                <span data-upload-percent="" className="ml-3 shrink-0 font-sans tabular-nums text-slate-600 dark:text-slate-400">{percent}%</span>
              )}
            </div>
            <div ref={track} className="relative h-10 w-full">
              {step === 'work' ? (
                <motion.span
                  data-upload-file=""
                  initial={still ? { opacity: 0 } : { opacity: 0, x: -CHIP }}
                  animate={{ opacity: 1, x }}
                  transition={{ duration: still ? dur.pop : UPLOAD.enter / 1000, ease: ease.out }}
                  className="absolute left-0 top-0 flex size-10 items-center justify-center rounded-md border border-slate-300 bg-card text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <FileText size={20} aria-hidden />
                </motion.span>
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-inv-ink">
                  {/* A wait, then the tick drawn: 650 ms in all. */}
                  <AnimatePresence mode="wait" initial={false}>
                    {step === 'confirm' && !ticked ? (
                      <motion.span key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: dur.press }}>
                        <LoaderCircle size={24} className="animate-spin motion-reduce:animate-none" aria-hidden />
                      </motion.span>
                    ) : step === 'confirm' ? (
                      <motion.span key="tick" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: UPLOAD.tick / 1000, ease: ease.out }}>
                        <Check size={24} strokeWidth={2.5} aria-hidden />
                      </motion.span>
                    ) : null}
                  </AnimatePresence>
                </span>
              )}
            </div>
            <div className={cn('relative text-sm', step === 'work' ? 'text-slate-600 dark:text-slate-400' : 'text-inv-ink')} data-upload-words="">
              {step === 'work' ? words : doneLabel}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** A file that could not be taken: the reason, said plainly, as an alert. */
export function UploadError({ reason, className }: { reason: string; className?: string }) {
  return (
    <p role="alert" data-upload="error" className={cn('text-sm text-red-700 dark:text-red-400', className)}>
      {reason}
    </p>
  );
}
