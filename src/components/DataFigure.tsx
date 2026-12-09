import React, { useState } from 'react';
import { Table2 } from 'lucide-react';
import type { DataFigure, ExamLanguage, FigLabel } from '../types/exam';
import { useLanguage } from '../utils/language';

/**
 * Draws the charts and tables of Data Analysis & Interpretation questions from plain data
 * (no image files): table, bar, line, pie, scatter, normal curve and 2/3-set Venn diagrams.
 * Charts print their values (like RRB papers do); scatter plots have a 5-unit grid and a
 * "Show data" table so values can be read exactly.
 */

const COLORS = ['#4f46e5', '#0d9488', '#f59e0b', '#e11d48', '#0284c7', '#7c3aed', '#65a30d', '#ea580c'];

function txt(l: FigLabel | undefined, lang: ExamLanguage): string {
  if (l === undefined) return '';
  if (typeof l === 'string') return l;
  return lang === 'hi' ? l.hi : l.en;
}

/** Title / note: Hindi over English in "both" mode. */
const BiLine: React.FC<{ l?: FigLabel; className?: string }> = ({ l, className }) => {
  const lang = useLanguage();
  if (l === undefined) return null;
  if (typeof l === 'string' || lang !== 'both') return <p className={className}>{txt(l, lang)}</p>;
  return (
    <p className={className}>
      {l.hi}
      <span className="block font-normal text-slate-500">{l.en}</span>
    </p>
  );
};

function fmt(n: number): string {
  return Number.isInteger(n) ? n.toLocaleString('en-IN') : String(Math.round(n * 100) / 100);
}

function niceStep(range: number, target = 5): number {
  const raw = range / target;
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  const m = raw / pow;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pow;
}

const W = 560;

// ------------------------------------------------------------------ table
const TableFig: React.FC<{ f: Extract<DataFigure, { kind: 'table' }> }> = ({ f }) => {
  const lang = useLanguage();
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full border-collapse text-xs sm:text-sm">
        <thead>
          <tr>
            {f.columns.map((c, i) => (
              <th key={i} className="border border-slate-300 bg-slate-100 px-2 py-1.5 text-left font-semibold text-slate-800">
                {txt(c, lang)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {f.rows.map((r, i) => (
            <tr key={i} className="odd:bg-white even:bg-slate-50">
              {r.map((c, j) => (
                <td key={j} className={`border border-slate-300 px-2 py-1 ${j === 0 ? 'font-medium text-slate-800' : 'tabular-nums text-slate-700'}`}>
                  {txt(c, lang)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/** Plain data table shown under a chart on request. */
const DataTable: React.FC<{ head: string[]; rows: Array<Array<string | number>> }> = ({ head, rows }) => (
  <div className="mt-2 overflow-x-auto">
    <table className="min-w-full border-collapse text-xs">
      <thead>
        <tr>
          {head.map((h, i) => (
            <th key={i} className="border border-slate-200 bg-slate-50 px-2 py-1 text-left font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j} className="border border-slate-200 px-2 py-0.5 tabular-nums">
                {typeof c === 'number' ? fmt(c) : c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

// ------------------------------------------------------------------ bar & line
const Legend: React.FC<{ items: string[] }> = ({ items }) =>
  items.length > 1 ? (
    <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-slate-700">
      {items.map((name, i) => (
        <span key={name} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
          {name}
        </span>
      ))}
    </div>
  ) : null;

const XYFig: React.FC<{ f: Extract<DataFigure, { kind: 'bar' | 'line' }> }> = ({ f }) => {
  const lang = useLanguage();
  const H = 300;
  const pad = { l: 52, r: 14, t: 18, b: 44 };
  const all = f.series.flatMap((s) => s.values);
  const max = Math.max(0, ...all);
  const min = Math.min(0, ...all);
  const step = niceStep(max - min);
  const top = Math.ceil(max / step) * step || step;
  const bottom = Math.floor(min / step) * step;
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const y = (v: number) => pad.t + plotH - ((v - bottom) / (top - bottom)) * plotH;
  const n = f.categories.length;
  const band = plotW / n;
  const cx = (i: number) => pad.l + band * i + band / 2;
  const ticks: number[] = [];
  for (let v = bottom; v <= top + 1e-9; v += step) ticks.push(Math.round(v * 1000) / 1000);
  const groupW = band * 0.72;
  const barW = groupW / f.series.length;
  const names = f.series.map((s) => txt(s.name, lang));
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-2xl" role="img" aria-label={txt(f.title, lang)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#e2e8f0" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#475569">
              {fmt(t)}
            </text>
          </g>
        ))}
        <line x1={pad.l} x2={pad.l} y1={pad.t} y2={pad.t + plotH} stroke="#94a3b8" />
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#94a3b8" />
        {f.categories.map((c, i) => (
          <text key={i} x={cx(i)} y={pad.t + plotH + 16} textAnchor="middle" fontSize="11" fill="#334155">
            {txt(c, lang)}
          </text>
        ))}
        {f.kind === 'bar'
          ? f.series.map((s, si) =>
              s.values.map((v, i) => {
                const x = cx(i) - groupW / 2 + si * barW;
                return (
                  <g key={`${si}-${i}`}>
                    <rect x={x + 1} y={Math.min(y(v), y(0))} width={barW - 2} height={Math.abs(y(0) - y(v))} fill={COLORS[si % COLORS.length]} rx="2" />
                    <text x={x + barW / 2} y={y(v) - 4} textAnchor="middle" fontSize="10" fontWeight="600" fill="#0f172a">
                      {fmt(v)}
                    </text>
                  </g>
                );
              }),
            )
          : f.series.map((s, si) => (
              <g key={si}>
                <polyline
                  points={s.values.map((v, i) => `${cx(i)},${y(v)}`).join(' ')}
                  fill="none"
                  stroke={COLORS[si % COLORS.length]}
                  strokeWidth="2.5"
                />
                {s.values.map((v, i) => (
                  <g key={i}>
                    <circle cx={cx(i)} cy={y(v)} r="3.5" fill={COLORS[si % COLORS.length]} />
                    <text
                      x={cx(i)}
                      y={si % 2 === 0 ? y(v) - 8 : y(v) + 16}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill={COLORS[si % COLORS.length]}
                    >
                      {fmt(v)}
                    </text>
                  </g>
                ))}
              </g>
            ))}
        {f.xLabel !== undefined && (
          <text x={pad.l + plotW / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#475569">
            {txt(f.xLabel, lang)}
          </text>
        )}
        {f.yLabel !== undefined && (
          <text transform={`translate(13 ${pad.t + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#475569">
            {txt(f.yLabel, lang)}
            {f.unit ? ` (${f.unit})` : ''}
          </text>
        )}
      </svg>
      <Legend items={names} />
    </>
  );
};

// ------------------------------------------------------------------ pie
const PieFig: React.FC<{ f: Extract<DataFigure, { kind: 'pie' }> }> = ({ f }) => {
  const lang = useLanguage();
  const total = f.slices.reduce((s, x) => s + x.value, 0) || 1;
  const R = 110;
  const C = { x: 130, y: 130 };
  const starts = f.slices.map((_, i) => f.slices.slice(0, i).reduce((sum, x) => sum + x.value, 0));
  const unit = f.unit ?? '';
  const valueText = (v: number) => (unit === '%' ? `${fmt(v)}%` : unit === '°' ? `${fmt(v)}°` : fmt(v));
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-center">
      <svg viewBox="0 0 260 260" className="h-auto w-56 shrink-0" role="img" aria-label={txt(f.title, lang)}>
        {f.slices.map((s, i) => {
          const a0 = (starts[i] / total) * Math.PI * 2 - Math.PI / 2;
          const a1 = ((starts[i] + s.value) / total) * Math.PI * 2 - Math.PI / 2;
          const large = a1 - a0 > Math.PI ? 1 : 0;
          const p0 = { x: C.x + R * Math.cos(a0), y: C.y + R * Math.sin(a0) };
          const p1 = { x: C.x + R * Math.cos(a1), y: C.y + R * Math.sin(a1) };
          const mid = (a0 + a1) / 2;
          const lx = C.x + R * 0.66 * Math.cos(mid);
          const ly = C.y + R * 0.66 * Math.sin(mid);
          return (
            <g key={i}>
              <path
                d={`M${C.x},${C.y} L${p0.x},${p0.y} A${R},${R} 0 ${large} 1 ${p1.x},${p1.y} Z`}
                fill={COLORS[i % COLORS.length]}
                stroke="#fff"
                strokeWidth="2"
              />
              {s.value / total >= 0.04 && (
                <text x={lx} y={ly + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">
                  {valueText(s.value)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <ul className="space-y-1 text-xs text-slate-700">
        {f.slices.map((s, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
            <span className="min-w-0">{txt(s.label, lang)}</span>
            <span className="ml-auto pl-3 font-semibold tabular-nums">{valueText(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

// ------------------------------------------------------------------ scatter
const ScatterFig: React.FC<{ f: Extract<DataFigure, { kind: 'scatter' }> }> = ({ f }) => {
  const lang = useLanguage();
  const H = 380;
  const pad = { l: 52, r: 16, t: 14, b: 44 };
  const xs = f.points.map((p) => p.x);
  const ys = f.points.map((p) => p.y);
  const span = (v: number[]) => Math.max(...v) - Math.min(...v);
  const stepX = niceStep(span(xs) || 10, 10);
  const stepY = niceStep(span(ys) || 10, 10);
  let x0 = Math.floor(Math.min(...xs) / stepX) * stepX - stepX;
  let x1 = Math.ceil(Math.max(...xs) / stepX) * stepX + stepX;
  let y0 = Math.floor(Math.min(...ys) / stepY) * stepY - stepY;
  let y1 = Math.ceil(Math.max(...ys) / stepY) * stepY + stepY;
  if (f.diagonal) {
    // same scale on both axes so y = x is a true 45° reference
    x0 = y0 = Math.max(0, Math.min(x0, y0));
    x1 = y1 = Math.max(x1, y1);
  }
  x0 = Math.max(Math.min(0, Math.min(...xs)), x0);
  y0 = Math.max(Math.min(0, Math.min(...ys)), y0);
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const sx = (v: number) => pad.l + ((v - x0) / (x1 - x0)) * plotW;
  const sy = (v: number) => pad.t + plotH - ((v - y0) / (y1 - y0)) * plotH;
  const ticksX: number[] = [];
  for (let v = x0; v <= x1 + 1e-9; v += stepX) ticksX.push(Math.round(v * 1000) / 1000);
  const ticksY: number[] = [];
  for (let v = y0; v <= y1 + 1e-9; v += stepY) ticksY.push(Math.round(v * 1000) / 1000);
  const minor = (step: number) => step / (step % 5 === 0 && step >= 10 ? 2 : 1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-2xl" role="img" aria-label={txt(f.title, lang)}>
      {/* minor grid (half steps) for exact reading */}
      {Array.from({ length: Math.round((x1 - x0) / minor(stepX)) + 1 }, (_, i) => x0 + i * minor(stepX)).map((v) => (
        <line key={`mx${v}`} x1={sx(v)} x2={sx(v)} y1={pad.t} y2={pad.t + plotH} stroke="#f1f5f9" />
      ))}
      {Array.from({ length: Math.round((y1 - y0) / minor(stepY)) + 1 }, (_, i) => y0 + i * minor(stepY)).map((v) => (
        <line key={`my${v}`} x1={pad.l} x2={W - pad.r} y1={sy(v)} y2={sy(v)} stroke="#f1f5f9" />
      ))}
      {ticksX.map((t) => (
        <g key={`x${t}`}>
          <line x1={sx(t)} x2={sx(t)} y1={pad.t} y2={pad.t + plotH} stroke="#e2e8f0" />
          <text x={sx(t)} y={pad.t + plotH + 15} textAnchor="middle" fontSize="11" fill="#475569">
            {fmt(t)}
          </text>
        </g>
      ))}
      {ticksY.map((t) => (
        <g key={`y${t}`}>
          <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} stroke="#e2e8f0" />
          <text x={pad.l - 6} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="#475569">
            {fmt(t)}
          </text>
        </g>
      ))}
      <rect x={pad.l} y={pad.t} width={plotW} height={plotH} fill="none" stroke="#94a3b8" />
      {f.diagonal && (
        <g>
          <line x1={sx(x0)} y1={sy(x0)} x2={sx(x1)} y2={sy(x1)} stroke="#94a3b8" strokeDasharray="6 4" />
          <text x={sx(x1) - 6} y={sy(x1) + 14} textAnchor="end" fontSize="11" fill="#64748b">
            y = x
          </text>
        </g>
      )}
      {f.points.map((p, i) => (
        <g key={i}>
          <circle cx={sx(p.x)} cy={sy(p.y)} r="5" fill={COLORS[0]} fillOpacity="0.85" stroke="#fff" />
          {p.label && (
            <text x={sx(p.x) + 7} y={sy(p.y) - 6} fontSize="11" fontWeight="700" fill="#1e293b">
              {p.label}
            </text>
          )}
        </g>
      ))}
      <text x={pad.l + plotW / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#475569">
        {txt(f.xLabel, lang)}
      </text>
      <text transform={`translate(13 ${pad.t + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#475569">
        {txt(f.yLabel, lang)}
      </text>
    </svg>
  );
};

// ------------------------------------------------------------------ normal curve
const NormalFig: React.FC<{ f: Extract<DataFigure, { kind: 'normal' }> }> = ({ f }) => {
  const lang = useLanguage();
  const H = 250;
  const pad = { l: 20, r: 20, t: 16, b: 48 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const z0 = -3.6;
  const z1 = 3.6;
  const sx = (z: number) => pad.l + ((z - z0) / (z1 - z0)) * plotW;
  const pdf = (z: number) => Math.exp(-(z * z) / 2);
  const sy = (z: number) => pad.t + plotH - pdf(z) * plotH * 0.95;
  const pts: string[] = [];
  for (let z = z0; z <= z1 + 1e-9; z += 0.05) pts.push(`${sx(z).toFixed(1)},${sy(z).toFixed(1)}`);
  const toZ = (v: number) => (v - f.mean) / f.sd;
  let shade: string | null = null;
  if (f.shadeFrom !== undefined || f.shadeTo !== undefined) {
    const a = Math.max(z0, toZ(f.shadeFrom ?? f.mean - 4 * f.sd));
    const b = Math.min(z1, toZ(f.shadeTo ?? f.mean + 4 * f.sd));
    const s: string[] = [`${sx(a)},${pad.t + plotH}`];
    for (let z = a; z <= b + 1e-9; z += 0.05) s.push(`${sx(z).toFixed(1)},${sy(z).toFixed(1)}`);
    s.push(`${sx(b)},${pad.t + plotH}`);
    shade = s.join(' ');
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-2xl" role="img" aria-label={txt(f.title, lang)}>
      {shade && <polygon points={shade} fill="#c7d2fe" />}
      <polyline points={pts.join(' ')} fill="none" stroke={COLORS[0]} strokeWidth="2.5" />
      <line x1={pad.l} x2={W - pad.r} y1={pad.t + plotH} y2={pad.t + plotH} stroke="#94a3b8" />
      {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
        <g key={k}>
          <line x1={sx(k)} x2={sx(k)} y1={sy(k)} y2={pad.t + plotH} stroke="#94a3b8" strokeDasharray={k === 0 ? undefined : '4 3'} />
          <text x={sx(k)} y={pad.t + plotH + 14} textAnchor="middle" fontSize="11" fontWeight="600" fill="#334155">
            {fmt(f.mean + k * f.sd)}
          </text>
          <text x={sx(k)} y={pad.t + plotH + 27} textAnchor="middle" fontSize="10" fill="#64748b">
            {k === 0 ? 'μ' : `μ${k > 0 ? '+' : '−'}${Math.abs(k)}σ`}
          </text>
        </g>
      ))}
      {f.xLabel !== undefined && (
        <text x={pad.l + plotW / 2} y={H - 4} textAnchor="middle" fontSize="11" fill="#475569">
          {txt(f.xLabel, lang)}
        </text>
      )}
    </svg>
  );
};

// ------------------------------------------------------------------ venn
const VennFig: React.FC<{ f: Extract<DataFigure, { kind: 'venn' }> }> = ({ f }) => {
  const lang = useLanguage();
  const three = f.sets.length >= 3;
  const val = (k: string) => (f.regions[k] === undefined ? '' : String(f.regions[k]));
  const circles = three
    ? [
        { x: 200, y: 135, c: COLORS[0] },
        { x: 320, y: 135, c: COLORS[1] },
        { x: 260, y: 230, c: COLORS[2] },
      ]
    : [
        { x: 215, y: 165, c: COLORS[0] },
        { x: 345, y: 165, c: COLORS[1] },
      ];
  const r = three ? 95 : 110;
  const spots: Record<string, [number, number]> = three
    ? { A: [160, 110], B: [360, 110], C: [260, 285], AB: [260, 100], AC: [205, 205], BC: [315, 205], ABC: [260, 170] }
    : { A: [165, 170], B: [395, 170], AB: [280, 170] };
  const labelPos = three
    ? [
        [120, 32],
        [400, 32],
        [260, 345],
      ]
    : [
        [150, 40],
        [410, 40],
      ];
  return (
    <svg viewBox={`0 0 ${W} 360`} className="mx-auto h-auto w-full max-w-2xl" role="img" aria-label={txt(f.title, lang)}>
      <rect x="20" y="10" width={W - 40} height="340" rx="10" fill="#f8fafc" stroke="#cbd5e1" />
      {circles.map((c, i) => (
        <circle key={i} cx={c.x} cy={c.y} r={r} fill={c.c} fillOpacity="0.13" stroke={c.c} strokeWidth="2" />
      ))}
      {f.sets.slice(0, circles.length).map((s, i) => (
        <text key={i} x={labelPos[i][0]} y={labelPos[i][1]} textAnchor="middle" fontSize="13" fontWeight="700" fill={circles[i].c}>
          {txt(s, lang)}
        </text>
      ))}
      {Object.entries(spots).map(([k, [x, y]]) =>
        val(k) ? (
          <text key={k} x={x} y={y + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill="#0f172a">
            {val(k)}
          </text>
        ) : null,
      )}
      {val('none') && (
        <text x={W - 34} y="338" textAnchor="end" fontSize="13" fontWeight="600" fill="#334155">
          {lang === 'hi' ? 'किसी में नहीं' : 'None'}: {val('none')}
        </text>
      )}
    </svg>
  );
};

// ------------------------------------------------------------------ wrapper
function dataRows(f: DataFigure, lang: ExamLanguage): { head: string[]; rows: Array<Array<string | number>> } | null {
  if (f.kind === 'bar' || f.kind === 'line') {
    return {
      head: [txt(f.xLabel, lang) || '', ...f.series.map((s) => txt(s.name, lang))],
      rows: f.categories.map((c, i) => [txt(c, lang), ...f.series.map((s) => s.values[i])]),
    };
  }
  if (f.kind === 'scatter') {
    return {
      head: ['', txt(f.xLabel, lang), txt(f.yLabel, lang)],
      rows: f.points.map((p, i) => [p.label ?? String(i + 1), p.x, p.y]),
    };
  }
  return null;
}

export const DataFigureView: React.FC<{ figure: DataFigure }> = ({ figure }) => {
  const lang = useLanguage();
  const [showData, setShowData] = useState(false);
  const data = dataRows(figure, lang);
  return (
    <figure className="rounded-xl border border-slate-200 bg-white p-3">
      <BiLine l={figure.title} className="mb-2 text-center text-xs font-bold text-slate-800 sm:text-sm" />
      {figure.kind === 'table' && <TableFig f={figure} />}
      {(figure.kind === 'bar' || figure.kind === 'line') && <XYFig f={figure} />}
      {figure.kind === 'pie' && <PieFig f={figure} />}
      {figure.kind === 'scatter' && <ScatterFig f={figure} />}
      {figure.kind === 'normal' && <NormalFig f={figure} />}
      {figure.kind === 'venn' && <VennFig f={figure} />}
      <BiLine l={figure.note} className="mt-2 text-[11px] leading-snug text-slate-600" />
      {data && figure.kind === 'scatter' && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowData((v) => !v);
            }}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline"
          >
            <Table2 className="h-3.5 w-3.5" />
            {showData ? 'Hide data' : 'Show data as a table'}
          </button>
          {showData && <DataTable head={data.head} rows={data.rows} />}
        </>
      )}
    </figure>
  );
};

/** All figures of a question, stacked (multi-source sets have two). */
export const QuestionFigures: React.FC<{ figures?: DataFigure[] }> = ({ figures }) => {
  if (!figures || figures.length === 0) return null;
  return (
    <div className="mb-4 grid gap-3">
      {figures.map((f, i) => (
        <DataFigureView key={i} figure={f} />
      ))}
    </div>
  );
};

/** Short note attached to a question (e.g. English-only RC). */
export const QuestionNote: React.FC<{ note?: string; noteHi?: string }> = ({ note, noteHi }) => {
  const lang = useLanguage();
  if (!note) return null;
  return (
    <p className="mb-3 rounded-lg bg-sky-50 px-3 py-1.5 text-[11px] font-medium text-sky-800 ring-1 ring-sky-200">
      {lang === 'hi' && noteHi ? noteHi : note}
    </p>
  );
};
