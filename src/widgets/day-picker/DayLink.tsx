"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ComponentProps } from "react";

/** Hovering this long counts as intent; passing the cursor across the calendar doesn't. */
const HOVER_INTENT_MS = 80;

/** Pulses the clicked day and (via CSS `:has`) dims the day panel until the new day arrives. */
function PendingMark() {
  const { pending } = useLinkStatus();
  return pending ? <span className="wb-day-pending" data-day-pending aria-hidden /> : null;
}

type Props = Omit<ComponentProps<typeof Link>, "href" | "prefetch"> & { href: string };

/**
 * A link to another day of the day view. Days aren't prefetched on sight (a
 * month is ~40 links, each a full server render); instead the day loads on
 * hover intent, focus or touch, so it's often ready by the click. The result
 * stays in the router cache for `staleTimes` (next.config.ts).
 */
export function DayLink({ href, children, ...rest }: Props) {
  const router = useRouter();
  const timer = useRef<number | undefined>(undefined);
  const prefetch = () => router.prefetch(href);
  const start = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(prefetch, HOVER_INTENT_MS);
  };
  const cancel = () => window.clearTimeout(timer.current);

  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={start}
      onMouseLeave={cancel}
      onFocus={prefetch}
      onTouchStart={prefetch}
      {...rest}
    >
      {children}
      <PendingMark />
    </Link>
  );
}
