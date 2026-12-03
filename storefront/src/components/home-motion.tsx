"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { MotionConfig, animate, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type Variants } from "motion/react";

// Motion for the home page. One easing and two springs, so every movement belongs to the same system.
const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 380, damping: 32 } as const;
const SOFT = { type: "spring", stiffness: 150, damping: 20 } as const;
const ONCE = { once: true, amount: 0.2 } as const;

// "user": anyone with prefers-reduced-motion gets end states without movement.
export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: EASE }}>
      {children}
    </MotionConfig>
  );
}

// Thin accent bar across the top of the viewport that fills as the page scrolls.
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 30,
    restDelta: 0.001,
  });
  return (
    <motion.div
      aria-hidden
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: 3,
        zIndex: 60,
        transformOrigin: "0 50%",
        scaleX,
        background: "var(--color-accent)",
      }}
    />
  );
}

// The hero opens out of an inset rounded window on first load.
export function HeroReveal({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ clipPath: "inset(7% 9% 7% 9% round 28px)", opacity: 0.4 }} animate={{ clipPath: "inset(0% 0% 0% 0% round 0px)", opacity: 1 }} transition={{ duration: 1.25, ease: EASE }}>
      {children}
    </motion.div>
  );
}

const item: Variants = {
  hidden: { opacity: 0, y: 36 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } },
};
const slideIn: Variants = {
  hidden: { opacity: 0, x: -24 },
  show: { opacity: 1, x: 0, transition: { duration: 0.6, ease: EASE } },
};
// Along the axis of a horizontal rail, so cards are never clipped by the rail's overflow while they move.
const slideFromRight: Variants = {
  hidden: { opacity: 0, x: 48 },
  show: { opacity: 1, x: 0, transition: { duration: 0.7, ease: EASE } },
};
const VARIANTS = { below: item, left: slideIn, right: slideFromRight };

// A container whose <StaggerItem> children rise in one after another when it scrolls into view.
export function Stagger({ children, style, className, delay = 0 }: { children: ReactNode; style?: CSSProperties; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      style={style}
      initial="hidden"
      whileInView="show"
      viewport={ONCE}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: 0.09, delayChildren: delay } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, style, from = "below" }: { children: ReactNode; style?: CSSProperties; from?: keyof typeof VARIANTS }) {
  return (
    <motion.div style={style} variants={VARIANTS[from]}>
      {children}
    </motion.div>
  );
}

// A single block that rises in when it scrolls into view.
export function Reveal({ children, style, delay = 0 }: { children: ReactNode; style?: CSSProperties; delay?: number }) {
  return (
    <motion.div style={style} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={ONCE} transition={{ duration: 0.9, ease: EASE, delay }}>
      {children}
    </motion.div>
  );
}

// Heading whose words slide up out of their own masks, the way type is set in editorial motion.
export function SplitHeading({ text, style, as = "h2" }: { text: string; style?: CSSProperties; as?: "h2" | "h3" }) {
  const Tag = motion[as];
  const words = text.split(" ");
  return (
    <Tag style={style} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.6 }} variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }} aria-label={text}>
      {words.map((word, i) => (
        // The space sits between the word boxes: trailing space inside an inline-block collapses away.
        <Fragment key={`${word}-${i}`}>
          {i > 0 ? " " : null}
          <span aria-hidden style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", paddingBottom: ".1em", marginBottom: "-.1em" }}>
            <motion.span style={{ display: "inline-block" }} variants={{ hidden: { y: "110%", rotate: 4 }, show: { y: "0%", rotate: 0, transition: { duration: 0.85, ease: EASE } } }}>
              {word}
            </motion.span>
          </span>
        </Fragment>
      ))}
    </Tag>
  );
}

// Counts up from zero the first time it is seen. Keeps any prefix or suffix ("₹499", "38%").
export function CountUp({ value, style }: { value: string; style?: CSSProperties }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.8 });
  const reduce = useReducedMotion();

  // The server renders the real value; on the client the number is written straight to the DOM
  // (zeroed until seen, then counted up), so there is no re-render per frame.
  useEffect(() => {
    const el = ref.current;
    const match = value.match(/^(\D*)(\d+)(\D*)$/);
    if (!el || !match || reduce) return;
    const [, pre = "", num = "0", post = ""] = match;
    if (!seen) {
      el.textContent = `${pre}0${post}`;
      return;
    }
    const controls = animate(0, Number(num), {
      duration: 1.4,
      ease: EASE,
      onUpdate: (n) => (el.textContent = `${pre}${Math.round(n)}${post}`),
    });
    return () => controls.stop();
  }, [seen, reduce, value]);

  return (
    <span ref={ref} style={style}>
      {value}
    </span>
  );
}

// Card that leans toward the pointer in 3D, with a soft glare following it.
export function Tilt({ children, style, speed }: { children: ReactNode; style?: CSSProperties; speed?: number }) {
  const reduce = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(py, [0, 1], [7, -7]), SOFT);
  const rotateY = useSpring(useTransform(px, [0, 1], [-9, 9]), SOFT);
  const glare = useTransform([px, py] as const, ([x = 0.5, y = 0.5]: number[]) => `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(255,255,255,.28), rgba(255,255,255,0) 55%)`);

  return (
    <div data-speed={speed} style={{ perspective: 1000, ...style }}>
      <motion.div
        style={{
          rotateX: reduce ? 0 : rotateX,
          rotateY: reduce ? 0 : rotateY,
          transformStyle: "preserve-3d",
          position: "relative",
        }}
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          px.set((event.clientX - rect.left) / rect.width);
          py.set((event.clientY - rect.top) / rect.height);
        }}
        onPointerLeave={() => {
          px.set(0.5);
          py.set(0.5);
        }}
        whileHover={{ scale: 1.02 }}
        transition={SOFT}
      >
        {children}
        {reduce ? null : (
          <motion.span
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background: glare,
              mixBlendMode: "soft-light",
            }}
          />
        )}
      </motion.div>
    </div>
  );
}

// Category chips with one shared pill that glides to the active chip.
export function ChipNav({ chips, active }: { chips: { slug: string; name: string }[]; active: string }) {
  const all = [{ slug: "", name: "All" }, ...chips];
  return (
    <nav aria-label="Filter new arrivals by category" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {all.map((chip) => {
        const on = chip.slug === active;
        return (
          <Link key={chip.slug || "all"} href={chip.slug ? `/?cat=${chip.slug}` : "/"} scroll={false} className="vk3-chip vk-chip-motion" aria-current={on} style={{ position: "relative", isolation: "isolate" }}>
            {on ? (
              <motion.span
                layoutId="home-chip"
                aria-hidden
                transition={SPRING}
                style={{
                  position: "absolute",
                  inset: -1,
                  zIndex: -1,
                  borderRadius: 999,
                  background: "var(--color-text)",
                }}
              />
            ) : null}
            {chip.name}
          </Link>
        );
      })}
    </nav>
  );
}

// Lifts on hover and presses in on tap.
export function Lift({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <motion.div style={style} whileHover={{ y: -4 }} whileTap={{ scale: 0.98 }} transition={SPRING}>
      {children}
    </motion.div>
  );
}

// Image that is wiped in from one side when it scrolls into view.
export function WipeIn({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <motion.div style={style} initial={{ clipPath: "inset(0 100% 0 0)" }} whileInView={{ clipPath: "inset(0 0% 0 0)" }} viewport={{ once: true, amount: 0.35 }} transition={{ duration: 1.1, ease: EASE }}>
      {children}
    </motion.div>
  );
}
