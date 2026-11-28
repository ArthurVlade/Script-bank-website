import React, { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

/**
 * Serene, art-directed editorial motion graphic depicting the ScriptHouse workflow:
 *   0 — Single .DOCX manuscript glides into a golden-hour light sweep
 *   1 — Manuscript gracefully fans apart into tabbed script folios
 *   2 — Active folio morphs smoothly into a Two-Column A/V layout (zero text loss)
 *   3 — Immutable auto-backup seal locks in cleanly
 *
 * Pure geometric typography bars, soft depth planes, and generous breathing room —
 * zero cluttered mini-dashboards or hardcoded catalog titles.
 */

const BEATS = [
  {
    id: 0,
    step: '01',
    title: 'Drop any .DOCX manuscript',
    caption: 'Single script or multi-script compendium — formatting, tables & RTL text stay intact.',
  },
  {
    id: 1,
    step: '02',
    title: 'Automatic script detection & tabs',
    caption: 'Distinct scripts split cleanly into organized tabs ready for focused reading.',
  },
  {
    id: 2,
    step: '03',
    title: 'Restyle without corruption',
    caption: 'Switch between teleprompter, two-column A/V, screenplay, or editorial views instantly.',
  },
  {
    id: 3,
    step: '04',
    title: 'Automatic backup on every change',
    caption: 'Every edit and format switch writes an immutable snapshot you can diff or restore.',
  },
];

export default function HeroMotionStage({ theme = 'light' }) {
  const [beat, setBeat] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return undefined;
    const id = setInterval(() => {
      setBeat((b) => (b + 1) % BEATS.length);
    }, 3800);
    return () => clearInterval(id);
  }, [paused]);

  const isDark = theme === 'dark';

  // Palette tuned harmoniously to Superhuman Golden Hour (Light) & Warm Obsidian (Dark)
  const paperBg = isDark ? '#23211e' : '#ffffff';
  const paperSub = isDark ? '#2b2824' : '#f7f5f0';
  const stroke = isDark ? '#3a3631' : '#e3e3e2';
  const inkStrong = isDark ? '#f2f0eb' : '#292827';
  const inkSoft = isDark ? '#6f6a63' : '#b8b4ad';
  const inkLine = isDark ? '#4a4640' : '#d8d4cc';
  const wine = isDark ? '#6d303c' : '#421d24';
  const lilac = '#d4c7ff';
  const violet = isDark ? '#b99eff' : '#714cb6';
  const lagoon = isDark ? '#4ade9b' : '#0c4243';

  const isSpread = beat >= 1;
  const isTwoCol = beat === 2;
  const isVault = beat === 3;

  return (
    <div
      className="motion-stage-shell"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      style={{
        position: 'relative',
        marginTop: 44,
        borderRadius: 24,
        border: '1px solid var(--border-hairline)',
        overflow: 'hidden',
        background: isDark
          ? 'radial-gradient(ellipse at 18% 18%, rgba(166, 102, 62, 0.22), transparent 55%), radial-gradient(ellipse at 82% 26%, rgba(113, 76, 182, 0.22), transparent 52%), #1b1917'
          : 'radial-gradient(ellipse at 18% 15%, rgba(226, 178, 128, 0.34), transparent 54%), radial-gradient(ellipse at 84% 25%, rgba(212, 199, 255, 0.45), transparent 52%), linear-gradient(180deg, #ede5d8 0%, #f2f0eb 100%)',
      }}
    >
      {/* Pure Art-Directed Choreographed SVG Stage */}
      <div style={{ padding: '28px 24px 12px', display: 'flex', justifyContent: 'center' }}>
        <svg
          viewBox="0 0 920 390"
          role="img"
          aria-label="Animated demonstration of ScriptHouse turning a DOCX file into tabbed, restyled, and backed-up scripts"
          style={{
            width: '100%',
            maxWidth: 880,
            height: 'auto',
            display: 'block',
            overflow: 'visible',
          }}
        >
          <defs>
            <linearGradient id="shScanGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={violet} stopOpacity="0" />
              <stop offset="50%" stopColor={violet} stopOpacity="0.85" />
              <stop offset="100%" stopColor={violet} stopOpacity="0" />
            </linearGradient>
            <linearGradient id="shScanGlow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lilac} stopOpacity="0" />
              <stop offset="50%" stopColor={lilac} stopOpacity="0.28" />
              <stop offset="100%" stopColor={lilac} stopOpacity="0" />
            </linearGradient>
            <filter id="softPaper" x="-10%" y="-10%" width="120%" height="125%">
              <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="#292827" floodOpacity={isDark ? '0.38' : '0.08'} />
            </filter>
          </defs>

          {/* Subtle Editorial Horizon Arc & Rhythm Dots */}
          <path
            d="M 70 336 Q 460 286 850 336"
            fill="none"
            stroke={stroke}
            strokeWidth="1"
            strokeDasharray="4 6"
            opacity="0.85"
          />

          {/* ================================================================
              BACK FOLIO #3 (Fans cleanly to the right in Stage 1+)
             ================================================================ */}
          <g
            style={{
              transform: isSpread
                ? 'translate(168px, 16px) rotate(4.5deg)'
                : 'translate(16px, 14px) rotate(1.5deg)',
              transformOrigin: '460px 210px',
              transition: 'transform 0.9s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.6s ease',
              opacity: isTwoCol ? 0.42 : 0.92,
            }}
          >
            {/* Top-Right Script Tab Ear */}
            <path
              d="M 550 56 L 636 56 Q 646 56 646 66 L 646 82 L 540 82 L 540 66 Q 540 56 550 56 Z"
              fill={paperSub}
              stroke={stroke}
              strokeWidth="1.2"
            />
            <text x="564" y="73" fontSize="11" fontWeight="600" fill={inkSoft} fontFamily="Inter, sans-serif">
              TAB 03
            </text>
            <rect x="272" y="80" width="376" height="252" rx="16" fill={paperSub} stroke={stroke} strokeWidth="1.2" />
            <rect x="304" y="114" width="136" height="10" rx="5" fill={inkSoft} opacity="0.45" />
            <rect x="304" y="140" width="302" height="7" rx="3.5" fill={inkLine} />
            <rect x="304" y="158" width="276" height="7" rx="3.5" fill={inkLine} />
            <rect x="304" y="176" width="290" height="7" rx="3.5" fill={inkLine} />
            <rect x="304" y="210" width="248" height="7" rx="3.5" fill={inkLine} />
            <rect x="304" y="228" width="265" height="7" rx="3.5" fill={inkLine} />
          </g>

          {/* ================================================================
              MIDDLE FOLIO #2 (Fans cleanly to the left in Stage 1+)
             ================================================================ */}
          <g
            style={{
              transform: isSpread
                ? 'translate(-168px, 16px) rotate(-4.5deg)'
                : 'translate(-14px, 8px) rotate(-1.5deg)',
              transformOrigin: '460px 210px',
              transition: 'transform 0.9s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.6s ease',
              opacity: isTwoCol ? 0.42 : 0.95,
            }}
          >
            {/* Top-Left Script Tab Ear */}
            <path
              d="M 284 56 L 370 56 Q 380 56 380 66 L 380 82 L 274 82 L 274 66 Q 274 56 284 56 Z"
              fill={paperSub}
              stroke={stroke}
              strokeWidth="1.2"
            />
            <text x="298" y="73" fontSize="11" fontWeight="600" fill={inkSoft} fontFamily="Inter, sans-serif">
              TAB 02
            </text>
            <rect x="272" y="80" width="376" height="252" rx="16" fill={paperSub} stroke={stroke} strokeWidth="1.2" />
            <rect x="304" y="114" width="152" height="10" rx="5" fill={inkSoft} opacity="0.5" />
            <rect x="304" y="140" width="302" height="7" rx="3.5" fill={inkLine} />
            <rect x="304" y="158" width="264" height="7" rx="3.5" fill={inkLine} />
            <rect x="304" y="176" width="286" height="7" rx="3.5" fill={inkLine} />
            <rect x="304" y="206" width="184" height="26" rx="8" fill={lilac} opacity="0.22" />
            <rect x="304" y="248" width="272" height="7" rx="3.5" fill={inkLine} />
          </g>

          {/* ================================================================
              CENTER HERO FOLIO #1 (Morphs seamlessly across all 4 beats!)
             ================================================================ */}
          <g
            filter="url(#softPaper)"
            style={{
              transform: isTwoCol ? 'scale(1.06, 1.02)' : 'scale(1)',
              transformOrigin: '460px 200px',
              transition: 'transform 0.75s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Active Lilac Mist Tab Ear (Rises cleanly in Stage 1+) */}
            <g
              style={{
                transform: isSpread ? 'translateY(0px)' : 'translateY(22px)',
                opacity: isSpread ? 1 : 0,
                transition: 'all 0.65s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <path
                d="M 412 44 L 512 44 Q 522 44 522 54 L 522 72 L 402 72 L 402 54 Q 402 44 412 44 Z"
                fill={lilac}
                stroke={isDark ? '#d4c7ff' : '#292827'}
                strokeWidth="1.2"
              />
              <text x="431" y="62" fontSize="11" fontWeight="700" fill="#292827" fontFamily="Inter, sans-serif">
                SCRIPT 01
              </text>
            </g>

            {/* Main Manuscript Card */}
            <rect x="256" y="70" width="408" height="266" rx="18" fill={paperBg} stroke={stroke} strokeWidth="1.3" />

            {/* Top Document Header Bar */}
            <rect x="288" y="96" width="66" height="20" rx="999" fill={beat === 0 ? wine : lilac} />
            <text
              x="321"
              y="109.5"
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill={beat === 0 ? '#ffffff' : '#292827'}
              fontFamily="Inter, sans-serif"
            >
              {beat === 0 ? '.DOCX' : isTwoCol ? 'A/V GRID' : isVault ? 'SAVED v4' : 'TABBED'}
            </text>

            {/* Stylized Editorial Title Bars (Never cluttered real text!) */}
            <rect x="368" y="100" width="194" height="12" rx="6" fill={inkStrong} opacity="0.88" />
            <line x1="288" y1="132" x2="632" y2="132" stroke={stroke} strokeWidth="1" />

            {/* Vertical Divider that fades in cleanly ONLY during Stage 2 (Two-Column A/V Morph) */}
            <line
              x1="406"
              y1="146"
              x2="406"
              y2="306"
              stroke={stroke}
              strokeWidth="1.2"
              style={{
                opacity: isTwoCol ? 1 : 0,
                transition: 'opacity 0.55s ease',
              }}
            />

            {/* Left Column Cue Pills (Slide cleanly into view during Two-Column A/V Stage 2) */}
            <g
              style={{
                opacity: isTwoCol ? 1 : 0,
                transform: isTwoCol ? 'translateX(0px)' : 'translateX(-12px)',
                transition: 'all 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <rect x="288" y="152" width="48" height="16" rx="4" fill={lilac} opacity="0.45" />
              <text x="296" y="163.5" fontSize="9.5" fontWeight="700" fill={violet} fontFamily="monospace">
                00:00
              </text>
              <rect x="288" y="176" width="98" height="6" rx="3" fill={inkSoft} opacity="0.55" />
              <rect x="288" y="188" width="76" height="6" rx="3" fill={inkSoft} opacity="0.4" />

              <rect x="288" y="224" width="48" height="16" rx="4" fill={lilac} opacity="0.45" />
              <text x="296" y="235.5" fontSize="9.5" fontWeight="700" fill={violet} fontFamily="monospace">
                01:45
              </text>
              <rect x="288" y="248" width="94" height="6" rx="3" fill={inkSoft} opacity="0.55" />
              <rect x="288" y="260" width="84" height="6" rx="3" fill={inkSoft} opacity="0.4" />
            </g>

            {/* Spoken Narration Typography Bars — Smoothly reflow right during Two-Column Morph! */}
            <g
              style={{
                transform: isTwoCol ? 'translateX(134px)' : 'translateX(0px)',
                transition: 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* Paragraph 1 */}
              <rect
                x="288"
                y="152"
                width={isTwoCol ? 204 : 334}
                height="9"
                rx="4.5"
                fill={inkStrong}
                opacity="0.78"
                style={{ transition: 'width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
              <rect
                x="288"
                y="170"
                width={isTwoCol ? 186 : 308}
                height="8"
                rx="4"
                fill={inkLine}
                style={{ transition: 'width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
              <rect
                x="288"
                y="186"
                width={isTwoCol ? 162 : 258}
                height="8"
                rx="4"
                fill={inkLine}
                style={{ transition: 'width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />

              {/* Highlighted Quote / Citation Block (Preserved in Every Style!) */}
              <rect
                x="288"
                y="212"
                width={isTwoCol ? 206 : 338}
                height="44"
                rx="10"
                fill={isDark ? 'rgba(212, 199, 255, 0.12)' : '#f4f0ff'}
                style={{ transition: 'width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
              <rect x="288" y="212" width="4" height="44" rx="2" fill={violet} />
              <rect
                x="306"
                y="224"
                width={isTwoCol ? 164 : 264}
                height="7.5"
                rx="3.75"
                fill={violet}
                opacity="0.72"
                style={{ transition: 'width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
              <rect
                x="306"
                y="239"
                width={isTwoCol ? 120 : 196}
                height="6.5"
                rx="3.25"
                fill={inkSoft}
                opacity="0.6"
                style={{ transition: 'width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />

              {/* Paragraph 2 */}
              <rect
                x="288"
                y="274"
                width={isTwoCol ? 196 : 318}
                height="8"
                rx="4"
                fill={inkLine}
                style={{ transition: 'width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
              <rect
                x="288"
                y="290"
                width={isTwoCol ? 148 : 240}
                height="8"
                rx="4"
                fill={inkLine}
                style={{ transition: 'width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </g>

            {/* Stage 0 Golden-Violet Optical Scan Beam */}
            {beat === 0 && (
              <g className="sh-scan-beam">
                <rect x="258" y="128" width="404" height="46" fill="url(#shScanGlow)" />
                <line x1="258" y1="151" x2="662" y2="151" stroke="url(#shScanGrad)" strokeWidth="2.2" />
              </g>
            )}

            {/* Stage 3 Immutable Auto-Backup Seal Badge (Floats cleanly at bottom-right corner) */}
            <g
              style={{
                opacity: isVault ? 1 : 0,
                transform: isVault ? 'translateY(0px) scale(1)' : 'translateY(10px) scale(0.95)',
                transformOrigin: '580px 300px',
                transition: 'all 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <rect
                x="484"
                y="276"
                width="162"
                height="42"
                rx="12"
                fill={wine}
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1"
              />
              <circle cx="508" cy="297" r="10" fill={lilac} />
              <path
                d="M 503.5 297 L 506.8 300.2 L 513 293.8"
                fill="none"
                stroke="#292827"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text x="526" y="294" fontSize="10.5" fontWeight="700" fill="#ffffff" fontFamily="Inter, sans-serif">
                Backup Saved
              </text>
              <text
                x="526"
                y="307"
                fontSize="9.5"
                fill="rgba(255,255,255,0.75)"
                fontFamily="Inter, sans-serif"
              >
                100% Text Intact
              </text>
            </g>
          </g>

          {/* Subtle Floating Ambient Accents (Lagoon & Lilac Dots) */}
          <circle cx="148" cy="128" r="5" fill={lilac} opacity="0.7" />
          <circle cx="774" cy="116" r="4" fill={lagoon} opacity="0.55" />
          <circle cx="754" cy="284" r="6" fill={lilac} opacity="0.45" />
        </svg>
      </div>

      {/* Calm Editorial Caption & Minimal 4-Beat Progress Bar */}
      <div
        style={{
          padding: '16px 28px 24px',
          borderTop: '1px solid var(--border-hairline)',
          background: 'var(--bg-glass)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ minWidth: 240, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <span
              className="sh-tabular"
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 999,
                background: 'var(--bg-lilac)',
                color: 'var(--text-on-lilac)',
              }}
            >
              STEP {BEATS[beat].step} OF 04
            </span>
            <span style={{ fontSize: 15.5, fontWeight: 600, color: 'var(--text-primary)' }}>
              {BEATS[beat].title}
            </span>
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
            {BEATS[beat].caption}
          </div>
        </div>

        {/* Quiet Step Dots + Play/Pause Control */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {BEATS.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-label={`View step ${b.step}: ${b.title}`}
                onClick={() => setBeat(i)}
                style={{
                  width: beat === i ? 28 : 8,
                  height: 8,
                  borderRadius: 999,
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  background: beat === i ? 'var(--bg-wine)' : 'var(--border-hairline)',
                  transition: 'width 0.3s ease, background-color 0.2s ease',
                }}
              />
            ))}
          </div>

          <button
            type="button"
            className="sh-btn-outline"
            onClick={() => setPaused((p) => !p)}
            style={{ height: 30, padding: '0 10px', fontSize: 12 }}
            aria-label={paused ? 'Resume animation' : 'Pause animation'}
          >
            {paused ? <Play size={12} /> : <Pause size={12} />}
            <span>{paused ? 'Play' : 'Pause'}</span>
          </button>
        </div>
      </div>

      <style>{`
        @keyframes shScanSweep {
          0% { transform: translateY(-48px); opacity: 0; }
          15% { opacity: 1; }
          85% { opacity: 1; }
          100% { transform: translateY(152px); opacity: 0; }
        }
        .sh-scan-beam {
          animation: shScanSweep 2.6s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
