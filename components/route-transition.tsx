"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

import { gsap } from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";

gsap.registerPlugin(DrawSVGPlugin);

const OVERLAY_FADE_DURATION = 0.2;
/** Returning to the home page skips the loader, so the wipe takes longer. */
const HOME_DRAW_DURATION = 1.2;
const DRAW_DURATION = 0.6;
/** Keep the completed wipe on screen briefly before fading the overlay. */
const OVERLAY_HOLD_DURATION = 0.4;
const NAVIGATION_FALLBACK = 3000;

/** The pathname the app was opened on. This module is loaded by the root
 *  layout on every page, so the value survives client-side navigation. */
const entryPathname =
  typeof window === "undefined" ? "/" : window.location.pathname;

/** True when the app was opened directly on the home page rather than arriving
 *  there through a client-side navigation. */
export function didLandOnHome() {
  return entryPathname === "/";
}

/** The wipe takes the opposite tone of the page it covers so it stays visible
 *  while it draws. Leaving a light blog post therefore uses ink, while every
 *  dark page uses alabaster. Both paths share one color, so there is no outline. */
const WIPE_ON_DARK = "#fafafa";
const WIPE_ON_LIGHT = "#1f1f1f";

/** Blog posts are the only light-themed routes (see `app/blog/[slug]`); the
 *  `/blog` index is still dark. */
function getWipeColor(pathname: string) {
  return pathname.startsWith("/blog/") && pathname !== "/blog/"
    ? WIPE_ON_LIGHT
    : WIPE_ON_DARK;
}

const WIPE_STROKE = 2;
const WIPE_EDGE_STROKE = 4;
const WIPE_FILL_STROKE = 300;
const WIPE_FILL_EDGE_STROKE = WIPE_FILL_STROKE + WIPE_EDGE_STROKE - WIPE_STROKE;

const SVG_PATH =
  "M13.4746 291.27C13.4746 291.27 100.646 -18.6724 255.617 16.8418C410.588 52.356 61.0296 431.197 233.017 546.326C431.659 679.299 444.494 21.0125 652.73 100.784C860.967 180.556 468.663 430.709 617.216 546.326C765.769 661.944 819.097 48.2722 988.501 120.156C1174.21 198.957 809.424 543.841 988.501 636.726C1189.37 740.915 1301.67 149.213 1301.67 149.213";

export function RouteTransition() {
  const router = useRouter();
  const pathname = usePathname();

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const edgePathRef = useRef<SVGPathElement | null>(null);
  const transitioningRef = useRef(false);
  const leaveTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const enterTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const drawDurationRef = useRef(DRAW_DURATION);
  const fallbackRef = useRef<number | null>(null);

  const resetOverlay = useCallback(() => {
    const overlay = overlayRef.current;
    if (overlay) {
      gsap.set(overlay, { autoAlpha: 0 });
      overlay.style.pointerEvents = "none";
    }

    const path = pathRef.current;
    const edgePath = edgePathRef.current;

    if (path && edgePath) {
      gsap.set([path, edgePath], {
        drawSVG: "0%",
        stroke: WIPE_ON_DARK,
      });
      gsap.set(path, { strokeWidth: WIPE_STROKE });
      gsap.set(edgePath, { strokeWidth: WIPE_EDGE_STROKE });
    }
  }, []);

  useEffect(() => {
    resetOverlay();

    return () => {
      leaveTimelineRef.current?.kill();
      enterTimelineRef.current?.kill();
    };
  }, [resetOverlay]);

  const runEnter = useCallback(() => {
    const overlay = overlayRef.current;
    const path = pathRef.current;
    const edgePath = edgePathRef.current;
    if (!overlay || !path || !edgePath) {
      return;
    }

    leaveTimelineRef.current?.kill();
    enterTimelineRef.current?.kill();

    const drawDuration = drawDurationRef.current;

    const timeline = gsap.timeline({ onComplete: resetOverlay });
    enterTimelineRef.current = timeline;

    timeline
      .to(
        [edgePath, path],
        {
          drawSVG: "100% 100%",
          duration: drawDuration,
          ease: "power2.inOut",
        },
        0,
      )
      .to(
        edgePath,
        {
          strokeWidth: WIPE_EDGE_STROKE,
          duration: drawDuration,
          ease: "power2.inOut",
        },
        0,
      )
      .to(
        path,
        {
          strokeWidth: WIPE_STROKE,
          duration: drawDuration,
          ease: "power2.inOut",
        },
        0,
      )
      .to(
        overlay,
        {
          autoAlpha: 0,
          duration: OVERLAY_FADE_DURATION,
          ease: "power2.inOut",
        },
        drawDuration + OVERLAY_HOLD_DURATION,
      );
  }, [resetOverlay]);

  useEffect(() => {
    if (!transitioningRef.current) {
      return;
    }

    transitioningRef.current = false;

    if (fallbackRef.current !== null) {
      window.clearTimeout(fallbackRef.current);
      fallbackRef.current = null;
    }

    runEnter();
  }, [pathname, runEnter]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      const target = event.target as Element | null;
      const anchor = target?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) {
        return;
      }

      if (anchor.target && anchor.target !== "_self") {
        return;
      }

      if (anchor.hasAttribute("download")) {
        return;
      }

      if (anchor.dataset.noRouteTransition !== undefined) {
        return;
      }

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) {
        return;
      }

      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) {
        return;
      }

      if (url.pathname === window.location.pathname) {
        return;
      }

      const overlay = overlayRef.current;
      if (!overlay || transitioningRef.current) {
        return;
      }

      event.preventDefault();
      transitioningRef.current = true;
      overlay.style.pointerEvents = "auto";

      enterTimelineRef.current?.kill();

      const wipeColor = getWipeColor(window.location.pathname);
      if (pathRef.current && edgePathRef.current) {
        gsap.set([pathRef.current, edgePathRef.current], {
          stroke: wipeColor,
        });
      }

      const drawDuration =
        url.pathname === "/" ? HOME_DRAW_DURATION : DRAW_DURATION;
      drawDurationRef.current = drawDuration;

      const timeline = gsap.timeline({
        onComplete: () => {
          router.push(`${url.pathname}${url.search}${url.hash}`);
        },
      });
      leaveTimelineRef.current = timeline;

      timeline
        .to(overlay, {
          autoAlpha: 1,
          duration: OVERLAY_FADE_DURATION,
          ease: "power2.inOut",
        })
        .to(
          [edgePathRef.current, pathRef.current],
          {
            drawSVG: "100%",
            duration: drawDuration,
            ease: "power2.inOut",
          },
          0,
        )
        .to(
          edgePathRef.current,
          {
            strokeWidth: WIPE_FILL_EDGE_STROKE,
            duration: drawDuration,
            ease: "power2.inOut",
          },
          0,
        )
        .to(
          pathRef.current,
          {
            strokeWidth: WIPE_FILL_STROKE,
            duration: drawDuration,
            ease: "power2.inOut",
          },
          0,
        );

      if (fallbackRef.current !== null) {
        window.clearTimeout(fallbackRef.current);
      }

      fallbackRef.current = window.setTimeout(() => {
        fallbackRef.current = null;

        if (!transitioningRef.current) {
          return;
        }

        transitioningRef.current = false;
        runEnter();
      }, NAVIGATION_FALLBACK);
    };

    document.addEventListener("click", handleClick, true);

    return () => {
      document.removeEventListener("click", handleClick, true);

      if (fallbackRef.current !== null) {
        window.clearTimeout(fallbackRef.current);
      }
    };
  }, [router, runEnter]);

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-180 flex items-center justify-center opacity-0"
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1316 664"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full scale-[1.3]"
      >
        <path
          ref={edgePathRef}
          d={SVG_PATH}
          stroke={WIPE_ON_DARK}
          strokeWidth={WIPE_EDGE_STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          ref={pathRef}
          d={SVG_PATH}
          stroke={WIPE_ON_DARK}
          strokeWidth={WIPE_STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
