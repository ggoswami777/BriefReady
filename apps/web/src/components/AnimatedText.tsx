import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

type MorphSample = {
  phrase: string;
  bucket: "confirmed" | "unclear" | "missing";
  label: string;
};

const MORPH_SAMPLES: MorphSample[] = [
  {
    phrase: '"by the 15 tareekh"',
    bucket: "unclear",
    label: "UNCLEAR · Month missing",
  },
  {
    phrase: '"around 5-10 pages"',
    bucket: "unclear",
    label: "UNCLEAR · Range undecided",
  },
  {
    phrase: '"e-commerce website"',
    bucket: "confirmed",
    label: "CONFIRMED · Exact quote",
  },
  {
    phrase: '"Budget is not decided"',
    bucket: "unclear",
    label: "UNCLEAR · Open scope",
  },
  {
    phrase: "Payment gateway",
    bucket: "missing",
    label: "MISSING · To be confirmed",
  },
];

export function TypewriterMorph() {
  const [sampleIndex, setSampleIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [deleting, setDeleting] = useState(false);

  const current = MORPH_SAMPLES[sampleIndex]!;

  useEffect(() => {
    const fullLength = current.phrase.length;

    let delay = deleting ? 26 : 46;
    if (!deleting && charCount === fullLength) {
      delay = 1800;
    } else if (deleting && charCount === 0) {
      delay = 260;
    }

    const timer = window.setTimeout(() => {
      if (!deleting) {
        if (charCount < fullLength) {
          setCharCount((c) => c + 1);
        } else {
          setDeleting(true);
        }
      } else if (charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        setDeleting(false);
        setSampleIndex((idx) => (idx + 1) % MORPH_SAMPLES.length);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [charCount, deleting, current.phrase.length]);

  const badgeStyles: Record<MorphSample["bucket"], string> = {
    confirmed:
      "border-emerald-500/40 bg-emerald-500/15 tone-emerald",
    unclear:
      "border-amber-500/40 bg-amber-500/15 tone-amber",
    missing:
      "border-rose-500/40 bg-rose-500/15 tone-rose",
  };

  return (
    <div className="inline-flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2.5 text-sm shadow-sm">
      <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
        Quote check:
      </span>
      <span className="min-w-[13.5rem] text-left font-mono text-sm font-medium text-[var(--text-primary)]">
        {current.phrase.slice(0, charCount)}
        <span className="caret-blink" aria-hidden="true" />
      </span>
      <span
        key={current.label}
        className={`animate-pop-in rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${badgeStyles[current.bucket]}`}
      >
        {current.label}
      </span>
    </div>
  );
}

type CountUpMetricProps = {
  target: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
};

export function CountUpMetric({
  target,
  prefix = "",
  suffix = "",
  decimals = 0,
  durationMs = 1100,
}: CountUpMetricProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started) {
      return;
    }

    let frameId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(target * eased);
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [started, target, durationMs]);

  return (
    <span ref={ref}>
      {prefix}
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}

type RevealBlockProps = {
  children: ReactNode;
  className?: string;
  delayMs?: number;
};

export function RevealBlock({
  children,
  className = "",
  delayMs = 0,
}: RevealBlockProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`reveal ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

type SpotlightCardProps = {
  children: ReactNode;
  className?: string;
};

export function SpotlightCard({
  children,
  className = "",
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  function handleMouseMove(event: MouseEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    el.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      className={`glass-card glass-card-interactive ${className}`}
    >
      {children}
    </div>
  );
}
