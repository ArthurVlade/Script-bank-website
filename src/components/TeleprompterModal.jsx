import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, FlipHorizontal, X, Minus, Plus } from 'lucide-react';

const APPENDIX_RE =
  /^(?:REFERENCES|PRIMARY\s+SOURCES|FACT[\-\s]?CHECK|APPENDIX|SOURCES|METADATA|FORENSIC\s+MEDIA|SEO\s*&\s*PACKAGING|PRODUCTION\s+NOTES|BIBLIOGRAPHY|CASE\s+DOSSIER|B[\-\s]?ROLL)/i;

export default function TeleprompterModal({ script, onClose }) {
  const [playing, setPlaying] = useState(false);
  const [wpm, setWpm] = useState(160);
  const [fontSize, setFontSize] = useState(36);
  const [mirrored, setMirrored] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const scrollerRef = useRef(null);

  // Filter strictly to spoken narration, acts, quotes, Arabic verses & narrator REF bars
  const prompterBlocks = React.useMemo(() => {
    const out = [];
    let inAppendix = false;
    for (const blk of script?.blocks || []) {
      if (blk.type === 'section_heading') {
        const clean = (blk.cleanHeading || blk.text || '').trim();
        if (APPENDIX_RE.test(clean)) {
          inAppendix = true;
          continue;
        }
        out.push(blk);
        continue;
      }
      if (inAppendix) continue;
      if (['paragraph', 'blockquote', 'arabic_quote', 'ref_callout'].includes(blk.type)) {
        out.push(blk);
      }
    }
    return out;
  }, [script]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setWpm((w) => Math.min(260, w + 10));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setWpm((w) => Math.max(80, w - 10));
      } else if (e.key === 'm' || e.key === 'M') {
        setMirrored((m) => !m);
      } else if (e.code === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!playing) return undefined;
    let raf;
    let last = performance.now();

    const step = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      const el = scrollerRef.current;
      if (el) {
        // Calibrate pixel velocity from WPM & font size
        const pxPerSec = (wpm / 160) * (fontSize * 1.45);
        el.scrollTop += pxPerSec * dt;
        const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
        const pct = Math.min(100, (el.scrollTop / maxScroll) * 100);
        setProgressPct(pct);
        if (el.scrollTop >= maxScroll - 2) {
          setPlaying(false);
          return;
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, wpm, fontSize]);

  const totalWords = script?.metrics?.spokenWords || 0;
  const totalSec = Math.round((totalWords / Math.max(wpm, 1)) * 60);
  const remSec = Math.max(0, Math.round(totalSec * (1 - progressPct / 100)));
  const remFormatted = `${Math.floor(remSec / 60)}m ${String(remSec % 60).padStart(2, '0')}s`;

  return (
    <div className={`teleprompter-stage ${mirrored ? 'mirrored' : ''}`}>
      {/* Top Studio Control Bar */}
      <div
        style={{
          padding: '12px 24px',
          background: '#171615',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
          zIndex: 160,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 18px',
              borderRadius: 999,
              border: 'none',
              background: playing ? '#d4c7ff' : '#421d24',
              color: playing ? '#191817' : '#ffffff',
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
            <span>{playing ? 'Pause (Space)' : 'Start Prompter (Space)'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
              setProgressPct(0);
            }}
            style={{
              background: 'rgba(255,255,255,0.08)',
              color: '#f2f0eb',
              border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: 8,
              padding: '7px 12px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
            }}
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>

        <div className="sh-tabular" style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>Speed:</span>
            <input
              type="range"
              min={80}
              max={250}
              step={5}
              value={wpm}
              onChange={(e) => setWpm(Number(e.target.value))}
            />
            <strong>{wpm} WPM</strong>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>Type:</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(22, s - 4))}
              style={{
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                padding: '4px 8px',
                cursor: 'pointer',
              }}
            >
              <Minus size={13} />
            </button>
            <strong>{fontSize}px</strong>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(62, s + 4))}
              style={{
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                padding: '4px 8px',
                cursor: 'pointer',
              }}
            >
              <Plus size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMirrored((m) => !m)}
            style={{
              background: mirrored ? '#d4c7ff' : 'rgba(255,255,255,0.08)',
              color: mirrored ? '#191817' : '#f2f0eb',
              border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: 8,
              padding: '6px 12px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
            }}
          >
            <FlipHorizontal size={14} /> Mirror (M)
          </button>

          <span style={{ fontSize: 13, color: '#d4c7ff' }}>Remaining: {remFormatted}</span>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: 8,
              padding: '6px 12px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 13,
            }}
          >
            <X size={15} /> Exit (Esc)
          </button>
        </div>
      </div>

      {/* Progress Hairline */}
      <div style={{ height: 3, background: 'rgba(255,255,255,0.08)' }}>
        <div style={{ width: `${progressPct}%`, height: '100%', background: '#d4c7ff' }} />
      </div>

      {/* Eye-Line Studio Guide Band */}
      <div className="teleprompter-eye-guide" />

      {/* Scrolling Teleprompter Viewport */}
      <div
        ref={scrollerRef}
        className="teleprompter-scroll-viewport"
        onScroll={(e) => {
          const el = e.currentTarget;
          const maxS = Math.max(1, el.scrollHeight - el.clientHeight);
          setProgressPct(Math.min(100, (el.scrollTop / maxS) * 100));
        }}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '32vh 10vw 55vh',
        }}
      >
        <div style={{ maxWidth: 960, margin: '0 auto', fontSize, lineHeight: 1.55 }}>
          <div style={{ fontSize: '0.5em', color: '#d4c7ff', marginBottom: 18, letterSpacing: '0.08em' }}>
            {script?.title}
          </div>

          {prompterBlocks.map((blk) => {
            if (blk.type === 'section_heading') {
              return (
                <div
                  key={blk.id}
                  style={{
                    margin: '1.2em 0 0.6em',
                    padding: '10px 18px',
                    borderRadius: 10,
                    background: 'rgba(212, 199, 255, 0.14)',
                    color: '#d4c7ff',
                    fontSize: '0.68em',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  }}
                >
                  {blk.cleanHeading || blk.text}
                </div>
              );
            }
            if (blk.type === 'arabic_quote') {
              return (
                <div
                  key={blk.id}
                  style={{
                    direction: 'rtl',
                    textAlign: 'right',
                    fontFamily: "'Amiri', serif",
                    fontSize: '1.25em',
                    color: '#4ade9b',
                    margin: '0.6em 0',
                  }}
                >
                  {blk.text}
                </div>
              );
            }
            if (blk.type === 'ref_callout') {
              return (
                <div
                  key={blk.id}
                  style={{
                    fontSize: '0.55em',
                    color: '#eab965',
                    margin: '0.2em 0 1em',
                    fontWeight: 600,
                  }}
                >
                  {blk.text}
                </div>
              );
            }
            return (
              <p
                key={blk.id}
                style={{
                  margin: '0 0 0.85em',
                  fontStyle: blk.type === 'blockquote' ? 'italic' : 'normal',
                  color: blk.type === 'blockquote' ? '#e2d9ff' : '#f5f3ee',
                }}
              >
                {(blk.runs && blk.runs.length > 0 ? blk.runs : [{ text: blk.text }]).map((r, i) => (
                  <span key={i} style={{ fontWeight: r.bold ? 750 : 460, color: r.bold ? '#ffffff' : undefined }}>
                    {r.text}
                  </span>
                ))}
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}
