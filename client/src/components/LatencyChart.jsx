import { useEffect, useRef, useState } from 'react';
import { formatTime } from '../format.js';

const HEIGHT = 220;
const PAD = { top: 12, right: 12, bottom: 24, left: 56 };

// The chart is drawn at the real pixel width, so text stays readable on phones.
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

// Rounds the axis maximum up to a clean number, such as 200 or 500.
function niceMax(value) {
  const step = 10 ** Math.floor(Math.log10(Math.max(value, 10)));
  return [1, 2, 5, 10].map((m) => m * step).find((candidate) => candidate >= value);
}

export default function LatencyChart({ checks }) {
  const [ref, width] = useWidth();
  const [hovered, setHovered] = useState(null);

  const points = [...checks].reverse(); // The API returns newest first.
  const times = points.map((check) => Date.parse(check.checkedAt));
  const maxMs = niceMax(Math.max(0, ...points.filter((c) => c.ok).map((c) => c.responseTimeMs)));
  const innerWidth = Math.max(width - PAD.left - PAD.right, 0);
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const baseline = PAD.top + innerHeight;

  const x = (i) => {
    const span = times.at(-1) - times[0];
    return PAD.left + (span ? ((times[i] - times[0]) / span) * innerWidth : innerWidth / 2);
  };
  const y = (ms) => baseline - (ms / maxMs) * innerHeight;

  // The line is broken at failed checks, so a failure never looks like a normal latency.
  let path = '';
  points.forEach((check, i) => {
    if (!check.ok) return;
    const command = points[i - 1]?.ok ? 'L' : 'M';
    path += `${command}${x(i)} ${y(check.responseTimeMs)} `;
  });

  function handlePointerMove(event) {
    const mouseX = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((_, i) => {
      if (Math.abs(x(i) - mouseX) < Math.abs(x(nearest) - mouseX)) nearest = i;
    });
    setHovered(nearest);
  }

  const active = points[hovered];

  return (
    <div ref={ref} className="chart">
      {points.length === 0 ? (
        <p className="muted">No checks in this range yet.</p>
      ) : (
        <>
          <p className="chart-readout">
            {active
              ? `${formatTime(active.checkedAt)}: ${active.ok ? `${active.responseTimeMs} ms` : `failed (${active.error})`}`
              : 'Response time of successful checks. ✕ marks a failed check.'}
          </p>
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label="Response time over time. The same data is in the table below."
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHovered(null)}
          >
            {[0, maxMs / 2, maxMs].map((value) => (
              <g key={value}>
                <line className="gridline" x1={PAD.left} x2={PAD.left + innerWidth} y1={y(value)} y2={y(value)} />
                <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end">{value} ms</text>
              </g>
            ))}
            <text x={PAD.left} y={HEIGHT - 6}>{new Date(times[0]).toLocaleTimeString()}</text>
            <text x={PAD.left + innerWidth} y={HEIGHT - 6} textAnchor="end">
              {new Date(times.at(-1)).toLocaleTimeString()}
            </text>

            <path className="line" d={path} />
            {points.map((check, i) => {
              if (!check.ok) {
                return <text key={check._id} className="fail-mark" x={x(i)} y={baseline - 2} textAnchor="middle">✕</text>;
              }
              // A lone success has no line to sit on, so it gets a dot.
              const isolated = !points[i - 1]?.ok && !points[i + 1]?.ok;
              return isolated && <circle key={check._id} className="dot" cx={x(i)} cy={y(check.responseTimeMs)} r="4" />;
            })}

            {active && (
              <g>
                <line className="crosshair" x1={x(hovered)} x2={x(hovered)} y1={PAD.top} y2={baseline} />
                {active.ok && <circle className="dot" cx={x(hovered)} cy={y(active.responseTimeMs)} r="4" />}
              </g>
            )}
          </svg>
        </>
      )}
    </div>
  );
}
