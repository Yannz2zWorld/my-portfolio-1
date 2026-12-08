import type { Project } from '../site'

/**
 * Illustrated covers built from each project's real details (commands, file names, formats).
 * They are drawings, not screenshots; set `image` in the config to use a real frame instead.
 */
export function ProjectVisual({ project }: { project: Project }) {
  if (project.image) {
    return <img src={project.image} alt={project.title} className="h-full w-full object-cover" loading="lazy" decoding="async" />
  }
  switch (project.visual) {
    case 'bot':
      return <BotVisual />
    case 'editor':
      return <EditorVisual />
    case 'kinetic':
      return <KineticVisual />
    case 'signature':
      return <SignatureVisual />
    case 'cinematic':
      return <CinematicVisual />
    case 'portfolio':
      return <PortfolioVisual />
  }
}

const GLYPHS: Record<string, string[]> = {
  Y: ['█   █', ' █ █ ', '  █  ', '  █  ', '  █  '],
  A: [' ███ ', '█   █', '█████', '█   █', '█   █'],
  N: ['█   █', '██  █', '█ █ █', '█  ██', '█   █'],
  I: ['███', ' █ ', ' █ ', ' █ ', '███'],
  ' ': ['  ', '  ', '  ', '  ', '  '],
}
const banner = (word: string) =>
  [0, 1, 2, 3, 4].map((r) => Array.from(word).map((ch) => GLYPHS[ch][r]).join(' ')).join('\n')

/** Block-letter terminal banner drawn as cells, so it never depends on a monospace font being present. */
function Banner({ word }: { word: string }) {
  const rows = banner(word).split('\n')
  const w = Math.max(...rows.map((r) => r.length))
  return (
    <svg viewBox={`0 0 ${w} ${rows.length}`} className="block h-auto w-[78%]" aria-label={word} role="img" shapeRendering="crispEdges">
      {rows.flatMap((r, y) => Array.from(r).map((ch, x) => (ch === '█' ? <rect key={`${x}-${y}`} x={x} y={y} width="0.92" height="0.92" fill="#c4c4c8" /> : null)))}
    </svg>
  )
}

function BotVisual() {
  return (
    <div className="absolute inset-0 grid grid-cols-[1.15fr_1fr] gap-[3cqw] bg-ink-900 p-[4cqw]" style={{ containerType: 'inline-size' }}>
      <div className="flex flex-col overflow-hidden border border-line-strong bg-ink-950">
        <div className="flex items-center justify-between border-b border-line px-[2cqw] py-[1.2cqw] font-mono text-[max(9px,1.25cqw)] text-mute">
          <span>~/roxy-ai</span>
          <span>node index.js</span>
        </div>
        <div className="flex-1 p-[2.2cqw] font-mono leading-[1.25]">
          <Banner word="YANN AI" />
          <ul className="mt-[2.4cqw] space-y-[0.9cqw] text-[max(9px,1.3cqw)]">
            <li className="text-silver">
              <span className="text-ice">›</span> koneksi Baileys siap
            </li>
            <li className="text-silver">
              <span className="text-ice">›</span> mode sewa: <span className="text-paper">on</span>
            </li>
            <li className="text-silver">
              <span className="text-ice">›</span> guard: antispam, antiphishing, antibot
            </li>
            <li className="text-silver">
              <span className="text-ice">›</span> plugin game dimuat
            </li>
            <li className="text-dim">
              <span className="text-ice">›</span> menunggu pesan<span className="ml-0.5 inline-block h-[1.2em] w-[0.55em] translate-y-[0.2em] animate-pulse bg-silver" />
            </li>
          </ul>
        </div>
      </div>
      <div className="flex flex-col justify-end gap-[1.6cqw] text-[max(10px,1.45cqw)] leading-snug">
        <p className="self-end bg-ink-800 px-[2cqw] py-[1.2cqw] font-mono text-paper">.menu</p>
        <div className="max-w-[92%] border-l-2 border-violet bg-ink-850 px-[2cqw] py-[1.4cqw]">
          <p className="text-mute">Roxy AI</p>
          <p className="mt-[0.4cqw] text-paper">Grup belum disewa, harap hubungi owner!</p>
        </div>
        <p className="self-end bg-ink-800 px-[2cqw] py-[1.2cqw] font-mono text-paper">.afk rapat</p>
        <div className="max-w-[92%] overflow-hidden border border-line-strong bg-ink-850">
          <div className="relative flex aspect-[16/7] items-center justify-center bg-[#eceae4]">
            <span className="font-serif text-[max(16px,4cqw)] font-extrabold leading-none text-ink-950">AFK</span>
            <span className="absolute bottom-[1cqw] right-[1.4cqw] text-[max(12px,2cqw)]" aria-hidden="true">
              🗿
            </span>
          </div>
          <p className="px-[2cqw] py-[1.2cqw] text-paper">Alasan : rapat</p>
        </div>
      </div>
    </div>
  )
}

function EditorVisual() {
  const bars = [62, 48, 0, 71, 55, 39, 0, 66, 44, 58]
  return (
    <div className="absolute inset-0 flex flex-col bg-[#121211]" style={{ containerType: 'inline-size' }}>
      <div className="flex items-end gap-px border-b border-line bg-ink-950 px-[4cqw] pt-[5cqw] font-mono text-[max(10px,3.6cqw)]">
        <span className="border-x border-t border-line-strong bg-[#121211] px-[3cqw] py-[1.6cqw] text-paper">lirikgw.py</span>
        <span className="px-[3cqw] py-[1.6cqw] text-dim">render.log</span>
      </div>
      <div className="flex-1 overflow-hidden px-[4cqw] py-[5cqw] font-mono text-[max(9px,3.4cqw)] leading-[2.05]">
        {[
          <span className="text-dim"># Song Title: Breathe</span>,
          <span className="text-dim"># Created By: YannSiapaSih?</span>,
          <span />,
          <span>
            <span className="text-violet">lirik</span> <span className="text-mute">=</span> <span className="text-silver">[</span>
          </span>,
          ...bars.map((w, i) =>
            w ? (
              <span className="inline-flex h-[0.62em] translate-y-[0.1em] items-center pl-[4cqw]">
                <span className="block h-full bg-[#2c2b28]" style={{ width: `${w * 0.9}cqw`, maxWidth: '100%' }} />
                {i === 4 && <span className="ml-[1cqw] inline-block h-[1.3em] w-[0.5em] animate-pulse bg-lavender" />}
              </span>
            ) : (
              <span />
            ),
          ),
        ].map((line, i) => (
          <div key={i} className="flex gap-[4cqw]">
            <span className="w-[5cqw] shrink-0 text-right text-[#45433e]">{i + 1}</span>
            <span className={`min-w-0 flex-1 ${i === 8 ? 'bg-[#1d1c1a]' : ''}`}>{line}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-line bg-ink-950 px-[4cqw] py-[2.2cqw] font-mono text-[max(9px,2.8cqw)] text-dim">
        <span>Python</span>
        <span>1080×1920 · 30 fps</span>
      </div>
      <p className="pointer-events-none absolute inset-x-0 bottom-[13cqw] text-center font-serif text-[max(12px,5cqw)] font-bold text-silver/80">AkuYannAjah</p>
    </div>
  )
}

function KineticVisual() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-ink-950" style={{ containerType: 'inline-size' }}>
      <div className="absolute inset-[6cqw] border border-dashed border-line-strong" aria-hidden="true" />
      <div className="absolute left-[6cqw] right-[6cqw] top-[38%] aspect-video border border-ice/50" aria-hidden="true">
        <span className="absolute -top-[5.5cqw] left-0 font-mono text-[max(9px,3cqw)] text-ice/80">16:9</span>
      </div>
      <span className="absolute left-[7.5cqw] top-[7.5cqw] font-mono text-[max(9px,3cqw)] text-dim">9:16</span>
      <p className="absolute left-[8cqw] top-[16%] font-serif text-[30cqw] leading-[0.8] text-paper">Yann</p>
      <p
        className="absolute right-[6cqw] top-[44%] font-sans text-[25cqw] font-extrabold leading-[0.8] tracking-[-0.05em] text-transparent"
        style={{ WebkitTextStroke: '1px #c4c4c8' }}
      >
        AJAH
      </p>
      <p className="absolute left-[8cqw] top-[63%] origin-left -rotate-90 font-mono text-[max(9px,3.2cqw)] tracking-[0.3em] text-mute">ON BEAT</p>
      <div className="absolute inset-x-[8cqw] bottom-[17cqw] flex h-[10cqw] items-end gap-[1.3cqw]" aria-hidden="true">
        {Array.from({ length: 22 }).map((_, i) => (
          <span
            key={i}
            className="kbar block flex-1 origin-bottom bg-silver/70"
            style={{ height: `${[40, 90, 30, 60][i % 4] - (i % 3) * 8}%`, animationDelay: `${(i % 4) * 0.12}s`, background: i % 4 === 1 ? '#c4c4c8' : undefined }}
          />
        ))}
      </div>
      <p className="absolute inset-x-0 bottom-[7cqw] text-center font-serif text-[max(11px,4.4cqw)] font-bold text-silver/80">YannAjah</p>
      <style>{`.kbar{animation:kbeat .96s cubic-bezier(.83,0,.17,1) infinite}@keyframes kbeat{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}`}</style>
    </div>
  )
}

function SignatureVisual() {
  return (
    <div className="checker absolute inset-0 flex items-center justify-center" style={{ containerType: 'inline-size' }}>
      <svg viewBox="0 0 800 420" className="h-[78%] w-[86%]" role="img" aria-label="Tanda tangan YannAjah di atas latar transparan">
        <text x="400" y="230" textAnchor="middle" fontFamily="'Mona Sans Variable', sans-serif" fontWeight="800" fontSize="150" letterSpacing="-6" fill="#f1f0f5">
          YannAjah
        </text>
        <path
          className="sig-swash"
          d="M120 268 C 230 318, 390 300, 520 276 S 700 250, 720 214"
          fill="none"
          stroke="#c4c4c8"
          strokeWidth="5"
          strokeLinecap="round"
          pathLength={1}
        />
        <circle cx="736" cy="206" r="8" fill="#c4c4c8" />
      </svg>
      <span className="absolute left-[3cqw] top-[3cqw] border border-line-strong bg-ink-950/80 px-[1.6cqw] py-[0.8cqw] font-mono text-[max(10px,1.4cqw)] text-silver">MOV alpha</span>
      <span className="absolute right-[3cqw] top-[3cqw] border border-line-strong bg-ink-950/80 px-[1.6cqw] py-[0.8cqw] font-mono text-[max(10px,1.4cqw)] text-silver">WebM alpha</span>
      <span className="absolute bottom-[3cqw] left-[3cqw] font-mono text-[max(10px,1.4cqw)] text-mute">transparansi: diverifikasi</span>
      <style>{`.sig-swash{stroke-dasharray:1;stroke-dashoffset:1;animation:sig 2.6s cubic-bezier(.16,1,.3,1) .3s forwards}@keyframes sig{to{stroke-dashoffset:0}}@media (prefers-reduced-motion:reduce){.sig-swash{stroke-dashoffset:0;animation:none}}`}</style>
    </div>
  )
}

function CinematicVisual() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ containerType: 'inline-size', background: 'linear-gradient(180deg,#0e0e0d 0%,#1b1917 55%,#0e0e0d 100%)' }}>
      <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="cv-light" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d9d4c8" stopOpacity=".22" />
            <stop offset="1" stopColor="#d9d4c8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M130 0 L230 0 L300 640 L60 640 Z" fill="url(#cv-light)" />
        {/* shoulders, shirt, tie */}
        <path d="M58 640 C 70 470, 120 430, 180 424 C 240 430, 290 470, 302 640 Z" fill="#111116" />
        <path d="M156 428 L180 470 L204 428 Z" fill="#1d1d25" />
        <path d="M174 452 L186 452 L192 560 L180 580 L168 560 Z" fill="#050507" />
        <rect x="164" y="372" width="32" height="60" fill="#0e0e13" />
        {/* head + hair */}
        <ellipse cx="180" cy="312" rx="64" ry="76" fill="#d9c9c4" />
        <path d="M112 300 C 106 220, 150 196, 186 198 C 236 200, 258 236, 250 300 C 236 262, 214 246, 180 246 C 150 248, 124 262, 112 300 Z" fill="#050507" />
        {/* glitch mask */}
        <rect x="112" y="282" width="138" height="54" fill="#050507" />
        <rect x="104" y="296" width="60" height="9" fill="#c4c4c8" opacity=".85" />
        <rect x="196" y="314" width="64" height="6" fill="#d9d4c8" opacity=".8" />
        <rect x="128" y="322" width="40" height="4" fill="#f1f0f5" opacity=".7" />
        {/* open hands */}
        <g fill="#d9c9c4">
          <ellipse cx="64" cy="520" rx="30" ry="16" />
          <ellipse cx="296" cy="520" rx="30" ry="16" />
        </g>
        <g stroke="#c4c4c8" strokeWidth="1.2" fill="none" opacity=".9">
          <circle cx="64" cy="482" r="14" />
          <circle cx="296" cy="482" r="14" />
        </g>
        <rect x="0" y="0" width="360" height="44" fill="#000" />
        <rect x="0" y="596" width="360" height="44" fill="#000" />
      </svg>
      <span className="absolute left-[4cqw] top-[24%] font-mono text-[max(9px,3.4cqw)] text-lavender">Claude AI</span>
      <span className="absolute right-[4cqw] top-[24%] font-mono text-[max(9px,3.4cqw)] text-lavender">Claude Code</span>
      <span className="absolute bottom-[2.4cqw] left-[4cqw] font-mono text-[max(9px,3cqw)] text-silver/70">00:00:24:16</span>
      <span className="absolute bottom-[2.4cqw] right-[4cqw] font-mono text-[max(9px,3cqw)] text-silver/70">30 fps</span>
    </div>
  )
}

/** The six forms the shards take, drawn as a contact sheet. */
function PortfolioVisual() {
  return <div className="absolute inset-0 bg-ink-900" />
}
