"use client";

import {
  memo,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";

// "CONTACT" sampled from Geist ExtraBold on a 171 x 24 dot grid. Each row is
// one line of cells; "0" is empty and "1"-"9" encodes how much of the cell the
// glyph covers. Lower numbers become smaller dots along curves and edges.
const WORDMARK_TIERS = [
  "000000079999999400000000000000000379999999500000000000005555550000000045555500003555555555555555555400000000455555500000000000000000069999999500000000005555555555555555554",
  "000008999999999995000000000000039999999999996000000000009999998000000099999900009999999999999999999900000000999999930000000000000008999999999997000000059999999999999999999",
  "000599999999999999700000000000699999999999999900000000009999999300000099999900008999999999999999999900000006999999980000000000000099999999999999900000059999999999999999999",
  "004999999999999999960000000006999999999999999990000000009999999900000099999900008999999999999999999900000009999999990000000000000999999999999999990000059999999999999999999",
  "009999999999999999990000000039999999999999999999000000009999999960000099999900008999999999999999999900000009999999995000000000009999999999999999995000059999999999999999999",
  "079999996000059999998000000099999996000009999999300000009999999990000099999900000444444999999444444000000089999999999000000000059999999000049999999000004444449999994444440",
  "099999950000005999999000000499999940000000999999900000009999999998000099999900000000000999999000000000000099999999999000000000099999990000000999999400000000009999990000000",
  "599999900000000999999400000799999800000000099999900000009999999999300099999900000000000999999000000000000499999799999700000000099999900000000899999600000000009999990000000",
  "999999500000000899999500000999999000000000099999950000009999999999900099999900000000000999999000000000000999999099999900000000699999900000000499999700000000009999990000000",
  "999999400000000000000000000999999000000000079999950000009999999999940099999900000000000999999000000000000999999069999900000000999999500000000000000000000000009999990000000",
  "999999000000000000000000000999999000000000059999960000009999999999990099999900000000000999999000000000005999994009999960000000999999300000000000000000000000009999990000000",
  "999999000000000000000000000999999000000000049999980000009999994999997099999900000000000999999000000000009999990009999990000000999999000000000000000000000000009999990000000",
  "999999000000000000000000000999999000000000049999980000009999990999999099999900000000000999999000000000009999980008999990000000999999000000000000000000000000009999990000000",
  "999999000000000000000000000999999000000000059999960000009999990099999999999900000000000999999000000000069999950003999998000000999999400000000000000000000000009999990000000",
  "999999400000000355555300000999999000000000079999950000009999990069999999999900000000000999999000000000099999998888999999000000999999600000000065555400000000009999990000000",
  "899999600000000999999700000999999300000000099999950000009999990009999999999900000000000999999000000000099999999999999999500000699999900000000599999900000000009999990000000",
  "499999900000000999999400000799999900000000399999900000009999990004999999999900000000000999999000000000799999999999999999900000099999900000000999999600000000009999990000000",
  "099999960000006999999000000399999950000000999999900000009999990000899999999900000000000999999000000000999999999999999999900000099999990000004999999300000000009999990000000",
  "079999998000079999996000000099999998000059999999000000009999990000099999999900000000000999999000000004999999999999999999960000049999999000069999999000000000009999990000000",
  "009999999999999999990000000009999999999999999997000000009999990000059999999900000000000999999000000009999993000000009999990000009999999999999999990000000000009999990000000",
  "000999999999999999930000000005999999999999999990000000009999990000009999999900000000000999999000000009999990000000009999990000000999999999999999960000000000009999990000000",
  "000399999999999999500000000000599999999999999900000000009999990000000999999900000000000999999000000069999970000000005999996000000099999999999999600000000000009999990000000",
  "000007999999999980000000000000008999999999994000000000009999990000000799999900000000000999999000000099999900000000000999999000000006999999999993000000000000009999990000000",
  "000000059999995000000000000000000059999996000000000000005555540000000055555500000000000455555000000055555500000000000455555000000000048999996000000000000000004555550000000",
] as const;

const ROWS = WORDMARK_TIERS.length;
const COLS = WORDMARK_TIERS[0].length;

// Every measurement inside the SVG is expressed in grid cells. Keeping the
// viewBox in cell units means stroke widths and radii scale linearly with the
// wordmark at every viewport size.
const CELL = 20;
const MAX_RADIUS = 4.7;
const MAX_STROKE_WIDTH = 1.9;
const OPEN_EDGE_TIER = 4;
const VIEWBOX_WIDTH = COLS * CELL;
const VIEWBOX_HEIGHT = ROWS * CELL;
// Hovering fades every dot inside a circular brush toward its inverted state.
// The brush reaches well past the glyphs so the effect still reads when the
// pointer drifts into the gaps around and between the letters.
const HOVER_RADIUS = CELL * 42;
// Time constants (seconds) for the brush easing. Smoothing each dot toward its
// target keeps the effect from snapping as the pointer crosses empty space,
// and the lingering fade keeps it alive briefly after the pointer leaves.
const FOLLOW_TIME_CONSTANT = 0.11;
const ATTACK_TIME_CONSTANT = 0.06;
const FADE_TIME_CONSTANT = 0.24;

type Dot = {
  id: number;
  col: number;
  row: number;
  radius: number;
  strokeWidth: number;
  filled: boolean;
};

// A deterministic per-cell coin flip gives the same mostly-hollow pattern on
// every render (and keeps SSR and hydration identical). Roughly one eighth of
// interior dots start filled.
function isFilled(col: number, row: number) {
  let value = Math.imul(col + 1, 374761393) + Math.imul(row + 1, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  value ^= value >>> 16;
  return ((value >>> 0) % 1000) / 1000 < 0.125;
}

const DOTS: Dot[] = WORDMARK_TIERS.flatMap((line, row) =>
  Array.from(line).flatMap((cell, col) => {
    const tier = Number(cell);
    if (!tier) return [];

    const scale = tier / 9;

    return [
      {
        id: row * COLS + col,
        col,
        row,
        radius: MAX_RADIUS * scale,
        strokeWidth: MAX_STROKE_WIDTH * Math.max(scale, 0.55),
        // Keep the small edge dots open by default; only the larger interior
        // dots get the mixed filled/hollow treatment.
        filled: tier > OPEN_EDGE_TIER && isFilled(col, row),
      },
    ];
  }),
);

const CELL_COUNT = ROWS * COLS;
const HAS_DOT = new Uint8Array(CELL_COUNT);
const BASE_FILLED = new Uint8Array(CELL_COUNT);
for (const dot of DOTS) {
  HAS_DOT[dot.id] = 1;
  if (dot.filled) BASE_FILLED[dot.id] = 1;
}

export const DotMatrixWordmark = memo(function DotMatrixWordmark() {
  const svgRef = useRef<SVGSVGElement>(null);
  const ringRefs = useRef<Array<SVGCircleElement | null>>([]);
  const discRefs = useRef<Array<SVGCircleElement | null>>([]);
  const pointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const pointerActiveRef = useRef(false);
  const intensityRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const activeIdsRef = useRef<number[]>([]);
  const scratchIdsRef = useRef<number[]>([]);
  const currentFillRef = useRef<Float32Array | null>(null);
  const writtenLevelRef = useRef<Int16Array | null>(null);
  const brushStampRef = useRef(new Uint32Array(CELL_COUNT));
  const stampRef = useRef(0);

  useEffect(() => {
    const current = new Float32Array(CELL_COUNT);
    for (const dot of DOTS) {
      current[dot.id] = dot.filled ? 1 : 0;
    }
    currentFillRef.current = current;
    writtenLevelRef.current = new Int16Array(CELL_COUNT).fill(-1);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameTimeRef.current = null;
    };
  }, []);

  const applyDotLevel = (dotId: number, fill: number) => {
    const written = writtenLevelRef.current;
    if (!written) return;

    const baseLevel = BASE_FILLED[dotId] ? 100 : 0;
    const level = Math.max(0, Math.min(100, Math.round(fill * 100)));

    if (level === baseLevel) {
      if (written[dotId] === -1) return;
      written[dotId] = -1;
      discRefs.current[dotId]?.style.removeProperty("fill-opacity");
      ringRefs.current[dotId]?.style.removeProperty("stroke-opacity");
      return;
    }

    if (written[dotId] === level) return;
    written[dotId] = level;

    const disc = discRefs.current[dotId];
    const ring = ringRefs.current[dotId];
    if (disc) disc.style.fillOpacity = String(level / 100);
    if (ring) {
      ring.style.strokeOpacity = (0.55 + (0.45 * level) / 100).toFixed(2);
    }
  };

  const startLoop = () => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(runAnimationFrame);
  };

  const runAnimationFrame = (now: number) => {
    rafRef.current = null;

    const current = currentFillRef.current;
    if (!current) return;

    const lastTime = lastFrameTimeRef.current;
    lastFrameTimeRef.current = now;
    const dt =
      lastTime === null ? 1 / 60 : Math.min((now - lastTime) / 1000, 0.05);

    const pointerActive = pointerActiveRef.current;
    const pointer = pointerRef.current;

    if (pointerActive && pointer) {
      intensityRef.current +=
        (1 - intensityRef.current) *
        (1 - Math.exp(-dt / ATTACK_TIME_CONSTANT));
    } else {
      intensityRef.current *= Math.exp(-dt / FADE_TIME_CONSTANT);
      if (intensityRef.current < 0.004) intensityRef.current = 0;
    }

    const intensity = intensityRef.current;
    const follow = 1 - Math.exp(-dt / FOLLOW_TIME_CONSTANT);
    const previousIds = activeIdsRef.current;
    const nextIds = scratchIdsRef.current;
    nextIds.length = 0;

    const stamp = stampRef.current + 1;
    stampRef.current = stamp;
    const brushStamp = brushStampRef.current;
    const svg = svgRef.current;

    if (intensity > 0 && pointer && svg) {
      const rect = svg.getBoundingClientRect();
      if (rect.width && rect.height) {
        const x = ((pointer.clientX - rect.left) / rect.width) * VIEWBOX_WIDTH;
        const y = ((pointer.clientY - rect.top) / rect.height) * VIEWBOX_HEIGHT;
        const radiusInCells = Math.ceil(HOVER_RADIUS / CELL);
        const radiusSquared = HOVER_RADIUS * HOVER_RADIUS;
        const centerCol = Math.floor(x / CELL);
        const centerRow = Math.floor(y / CELL);

        for (
          let row = centerRow - radiusInCells;
          row <= centerRow + radiusInCells;
          row += 1
        ) {
          if (row < 0 || row >= ROWS) continue;

          const dy = y - (row + 0.5) * CELL;
          const dySquared = dy * dy;

          for (
            let col = centerCol - radiusInCells;
            col <= centerCol + radiusInCells;
            col += 1
          ) {
            if (col < 0 || col >= COLS) continue;

            const dotId = row * COLS + col;
            if (!HAS_DOT[dotId]) continue;

            const dx = x - (col + 0.5) * CELL;
            const distanceSquared = dx * dx + dySquared;
            if (distanceSquared > radiusSquared) continue;

            brushStamp[dotId] = stamp;

            // Fully inverted at the center, easing back to the base state at
            // the edge of the hover circle. The lingering intensity lets the
            // brush fade out smoothly once the pointer moves away.
            const proximity = 1 - Math.sqrt(distanceSquared) / HOVER_RADIUS;
            const strength =
              proximity * proximity * (3 - 2 * proximity) * intensity;
            const base = BASE_FILLED[dotId] ? 1 : 0;
            const target = base + (1 - 2 * base) * strength;

            const fill = current[dotId] + (target - current[dotId]) * follow;
            current[dotId] = fill;
            applyDotLevel(dotId, fill);

            const baseLevel = base ? 100 : 0;
            if (
              Math.round(fill * 100) !== baseLevel ||
              Math.abs(target - fill) > 0.004
            ) {
              nextIds.push(dotId);
            }
          }
        }
      }
    }

    // Dots outside the brush ease back to their base state instead of
    // snapping there.
    for (let index = 0; index < previousIds.length; index += 1) {
      const dotId = previousIds[index];
      if (brushStamp[dotId] === stamp) continue;

      const base = BASE_FILLED[dotId] ? 1 : 0;
      let fill = current[dotId] + (base - current[dotId]) * follow;
      if (Math.abs(base - fill) < 0.004) fill = base;
      current[dotId] = fill;
      applyDotLevel(dotId, fill);

      const baseLevel = base ? 100 : 0;
      if (Math.round(fill * 100) !== baseLevel) {
        nextIds.push(dotId);
      }
    }

    activeIdsRef.current = nextIds;
    scratchIdsRef.current = previousIds;

    if (pointerActive || intensity > 0 || nextIds.length > 0) {
      rafRef.current = window.requestAnimationFrame(runAnimationFrame);
    } else {
      lastFrameTimeRef.current = null;
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    // Touch taps shouldn't alter dots on their way to navigating; leave the
    // hover interaction to pointers that can genuinely hover.
    if (event.pointerType === "touch") return;

    pointerRef.current = { clientX: event.clientX, clientY: event.clientY };
    pointerActiveRef.current = true;
    startLoop();
  };

  const handlePointerLeave = () => {
    if (!pointerActiveRef.current) return;
    pointerActiveRef.current = false;
    startLoop();
  };

  return (
    <Link
      href="/contact"
      aria-label="Contact Eric Lin"
      className="-my-5 block w-full cursor-pointer select-none rounded-sm py-5 outline-offset-8"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
        width={VIEWBOX_WIDTH}
        height={VIEWBOX_HEIGHT}
        aria-hidden="true"
        focusable="false"
        className="dot-wordmark block h-auto w-full overflow-visible"
      >
        {DOTS.map((dot) => (
          <g
            key={dot.id}
            className={`dot-wordmark__dot ${
              dot.filled ? "is-base-filled" : ""
            }`}
            transform={`translate(${(dot.col + 0.5) * CELL} ${
              (dot.row + 0.5) * CELL
            })`}
          >
            <circle
              ref={(node) => {
                ringRefs.current[dot.id] = node;
              }}
              r={dot.radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={dot.strokeWidth}
              className="dot-wordmark__ring"
            />
            <circle
              ref={(node) => {
                discRefs.current[dot.id] = node;
              }}
              r={MAX_RADIUS}
              fill="currentColor"
              className="dot-wordmark__disc"
            />
          </g>
        ))}
      </svg>
    </Link>
  );
});
