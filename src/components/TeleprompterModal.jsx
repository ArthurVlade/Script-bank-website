import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  FlipHorizontal,
  X,
  SkipBack,
  SkipForward,
  AlignJustify,
  Crosshair,
  Sliders,
} from 'lucide-react';

const APPENDIX_RE =
  /^(?:VERIFIED\s+(?:REFERENCES|SOURCES)|REFERENCES|PRIMARY\s+SOURCES|FACT[\-\s]?CHECK|APPENDIX|SOURCES|METADATA|FORENSIC\s+MEDIA|SEO\s*&\s*PACKAGING|PRODUCTION\s+NOTES|BIBLIOGRAPHY|CASE\s+DOSSIER|B[\-\s]?ROLL|PACKAGING\s+SNAPSHOT|YOUTUBE\s+PACKAGING)/i;

/**
 * Splits a spoken block's runs into individual sentences so smooth auto-scroll
 * and sentence-lock modes can track exact word-count pacing cleanly.
 */
function splitBlockIntoSentences(blk) {
  const runs = blk.runs && blk.runs.length > 0 ? blk.runs : [{ text: blk.text || '' }];
  const sentences = [];
  let currentRuns = [];

  const flush = () => {
    const plain = currentRuns.map((r) => r.text).join('').trim();
    if (!plain) {
      currentRuns = [];
      return;
    }
    const words = (plain.match(/[A-Za-z0-9'\u2019\-]+/g) || []).length;
    sentences.push({
      runs: currentRuns,
      text: plain,
      words: Math.max(words, 2),
    });
    currentRuns = [];
  };

  const BOUNDARY_RE = /([.!?…؟]+["”’')\]]*(?:\s+|$))/g;

  for (const run of runs) {
    const text = run.text || '';
    if (!text) continue;
    let lastIdx = 0;
    BOUNDARY_RE.lastIndex = 0;
    let match;
    while ((match = BOUNDARY_RE.exec(text)) !== null) {
      const end = match.index + match[0].length;
      const chunk = text.slice(lastIdx, end);
      if (chunk) {
        currentRuns.push({ ...run, text: chunk });
      }
      const prevTail = currentRuns
        .map((r) => r.text)
        .join('')
        .trim();
      const isAbbrev = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|No|Ch|Vol|al|ibn|c|ca|p|pp|ed|trans)\.$/i.test(
        prevTail
      );
      if (!isAbbrev) {
        flush();
      }
      lastIdx = end;
    }
    if (lastIdx < text.length) {
      currentRuns.push({ ...run, text: text.slice(lastIdx) });
    }
  }
  flush();

  if (sentences.length === 0 && (blk.text || '').trim()) {
    const plain = blk.text.trim();
    const words = (plain.match(/[A-Za-z0-9'\u2019\-]+/g) || []).length;
    sentences.push({ runs, text: plain, words: Math.max(words, 2) });
  }
  return sentences;
}

export default function TeleprompterModal({ script, onClose }) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  );
  const [playing, setPlaying] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [mode, setMode] = useState('smooth'); // 'smooth' | 'sentence'
  const [wpm, setWpm] = useState(160);
  const [fontSize, setFontSize] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth <= 640 ? 23 : 32
  );
  const [mirrored, setMirrored] = useState(false);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(0);
  const [progressPct, setProgressPct] = useState(0);

  const scrollerRef = useRef(null);
  const contentRef = useRef(null);
  const sentenceRefs = useRef([]);
  const floatScrollRef = useRef(0);
  const isProgrammaticScrollRef = useRef(false);
  const activeSentenceIdxRef = useRef(0);

  // Lock background page scroll on iOS/Android & track mobile viewport
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    const onResize = () => setIsMobile(window.innerWidth <= 640);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Build 100% PURE SPOKEN SCRIPT items ONLY — zero headings, zero ref bars, zero cues, zero tables, zero appendices!
  const { items, sentences, acts } = useMemo(() => {
    const outItems = [];
    const outSentences = [];
    const outActs = [];
    let inAppendix = false;

    for (const blk of script?.blocks || []) {
      if (blk.type === 'section_heading' || blk.type === 'sub_heading') {
        const clean = (blk.cleanHeading || blk.text || '').trim();
        if (APPENDIX_RE.test(clean)) {
          inAppendix = true;
          continue;
        }
        if (blk.type === 'section_heading' && clean) {
          outActs.push({
            title: clean,
            firstSentenceIdx: outSentences.length,
          });
        }
        // Do NOT push headings into outItems — keep the teleprompter strictly spoken script only!
        continue;
      }
      if (inAppendix) continue;

      if (blk.type === 'arabic_quote') {
        const sIdx = outSentences.length;
        const words = Math.max((blk.text || '').trim().split(/\s+/).length, 4);
        outSentences.push({ idx: sIdx, words, text: blk.text });
        outItems.push({ kind: 'arabic', id: blk.id, text: blk.text, sentenceIdx: sIdx });
      } else if (
        blk.type === 'paragraph' ||
        blk.type === 'blockquote' ||
        blk.type === 'list_item'
      ) {
        const segs = splitBlockIntoSentences(blk);
        if (segs.length === 0) continue;
        const mapped = segs.map((seg) => {
          const sIdx = outSentences.length;
          outSentences.push({ idx: sIdx, words: seg.words, text: seg.text });
          return { ...seg, sentenceIdx: sIdx };
        });
        outItems.push({
          kind: blk.type,
          id: blk.id,
          sentences: mapped,
        });
      }
    }

    return { items: outItems, sentences: outSentences, acts: outActs };
  }, [script]);

  const totalSpokenWords = useMemo(
    () => sentences.reduce((acc, s) => acc + s.words, 0) || script?.metrics?.spokenWords || 1,
    [sentences, script]
  );

  const eyeRatio = isMobile ? 0.32 : 0.35;

  const scrollToSentence = useCallback(
    (idx, smooth = true) => {
      if (!sentences.length) return;
      const clamped = Math.max(0, Math.min(sentences.length - 1, idx));
      setActiveSentenceIdx(clamped);
      activeSentenceIdxRef.current = clamped;

      const scroller = scrollerRef.current;
      const node = sentenceRefs.current[clamped];
      if (!scroller || !node) return;

      let targetTop = 0;
      if (clamped > 0 || playing) {
        const nodeRect = node.getBoundingClientRect();
        const eyeLineY = window.innerHeight * eyeRatio;
        const lineHalf = Math.min(nodeRect.height, fontSize * 1.62) * 0.5;
        targetTop = Math.max(0, scroller.scrollTop + (nodeRect.top + lineHalf - eyeLineY));
      }

      floatScrollRef.current = targetTop;
      isProgrammaticScrollRef.current = true;
      scroller.scrollTo({ top: targetTop, behavior: smooth ? 'smooth' : 'auto' });
      setTimeout(
        () => {
          isProgrammaticScrollRef.current = false;
        },
        smooth ? 360 : 40
      );

      const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
      setProgressPct(Math.min(100, (targetTop / maxScroll) * 100));
    },
    [sentences.length, fontSize, eyeRatio, playing]
  );

  const detectSentenceAtEyeLine = useCallback(() => {
    if (sentences.length === 0) return 0;
    const eyeY = window.innerHeight * eyeRatio;

    let lo = 0;
    let hi = sentences.length - 1;
    let best = activeSentenceIdxRef.current;

    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const el = sentenceRefs.current[mid];
      if (!el) break;
      const r = el.getBoundingClientRect();
      if (r.top <= eyeY && r.bottom >= eyeY) {
        best = mid;
        break;
      }
      if (r.bottom < eyeY) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return best;
  }, [sentences.length, eyeRatio]);

  // Keyboard shortcuts for desktop users
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setWpm((w) => Math.min(360, w + 10));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setWpm((w) => Math.max(60, w - 10));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        scrollToSentence(activeSentenceIdxRef.current + 1, true);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        scrollToSentence(activeSentenceIdxRef.current - 1, true);
      } else if (e.key === 'm' || e.key === 'M') {
        setMirrored((m) => !m);
      } else if (e.code === 'Escape') {
        if (showSettings) setShowSettings(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, scrollToSentence, showSettings]);

  // Smooth Auto-Scroll Engine
  useEffect(() => {
    if (!playing || mode !== 'smooth') return undefined;

    const scroller = scrollerRef.current;
    if (!scroller) return undefined;

    floatScrollRef.current = scroller.scrollTop;

    let rafId;
    let lastTime = performance.now();
    let frameCounter = 0;

    const tick = (now) => {
      const dt = Math.min(0.5, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const el = scrollerRef.current;
      const contentEl = contentRef.current;
      if (!el || !contentEl) return;

      const textHeightPx = Math.max(300, contentEl.scrollHeight);
      const totalDurationSec = Math.max(5, (totalSpokenWords / Math.max(wpm, 40)) * 60);
      const basePxPerSec = Math.max(
        textHeightPx / totalDurationSec,
        (wpm / 60) * (fontSize * 0.28)
      );

      let effectivePxPerSec = basePxPerSec;
      const curNode = sentenceRefs.current[activeSentenceIdxRef.current];
      const curSent = sentences[activeSentenceIdxRef.current];
      if (curNode && curSent && curSent.words > 0) {
        const sentRect = curNode.getBoundingClientRect();
        if (sentRect.height > 8) {
          const sentDurationSec = (curSent.words / Math.max(wpm, 40)) * 60;
          const localPxPerSec = sentRect.height / Math.max(0.4, sentDurationSec);
          effectivePxPerSec = Math.max(
            basePxPerSec * 0.75,
            basePxPerSec * 0.55 + localPxPerSec * 0.45
          );
        }
      }

      const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
      floatScrollRef.current = Math.min(maxScroll, floatScrollRef.current + effectivePxPerSec * dt);
      el.scrollTop = floatScrollRef.current;

      frameCounter += 1;
      if (frameCounter % 4 === 0) {
        const pct = Math.min(100, (floatScrollRef.current / maxScroll) * 100);
        setProgressPct(pct);
        const eyeIdx = detectSentenceAtEyeLine();
        if (eyeIdx !== activeSentenceIdxRef.current) {
          activeSentenceIdxRef.current = eyeIdx;
          setActiveSentenceIdx(eyeIdx);
        }
      }

      if (floatScrollRef.current >= maxScroll - 2) {
        setProgressPct(100);
        setPlaying(false);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, mode, wpm, fontSize, totalSpokenWords, sentences, detectSentenceAtEyeLine]);

  // Sentence Lock Engine
  useEffect(() => {
    if (!playing || mode !== 'sentence') return undefined;
    const curSent = sentences[activeSentenceIdx];
    if (!curSent) {
      setPlaying(false);
      return undefined;
    }

    const durationMs = Math.max(
      700,
      Math.round((curSent.words / Math.max(wpm, 40)) * 60000) + 220
    );

    const timer = setTimeout(() => {
      if (activeSentenceIdx + 1 >= sentences.length) {
        setPlaying(false);
        return;
      }
      scrollToSentence(activeSentenceIdx + 1, true);
    }, durationMs);

    return () => clearTimeout(timer);
  }, [playing, mode, activeSentenceIdx, wpm, sentences, scrollToSentence]);

  const handleManualScroll = (e) => {
    const el = e.currentTarget;
    if (isProgrammaticScrollRef.current) return;
    if (playing && Math.abs(el.scrollTop - floatScrollRef.current) <= 2.5) return;

    floatScrollRef.current = el.scrollTop;
    const maxS = Math.max(1, el.scrollHeight - el.clientHeight);
    setProgressPct(Math.min(100, (el.scrollTop / maxS) * 100));
    const eyeIdx = detectSentenceAtEyeLine();
    if (eyeIdx !== activeSentenceIdxRef.current) {
      activeSentenceIdxRef.current = eyeIdx;
      setActiveSentenceIdx(eyeIdx);
    }
  };

  const remainingWords = useMemo(() => {
    let sum = 0;
    for (let i = activeSentenceIdx; i < sentences.length; i++) {
      sum += sentences[i].words;
    }
    return sum;
  }, [activeSentenceIdx, sentences]);

  const remSec = Math.max(0, Math.round((remainingWords / Math.max(wpm, 1)) * 60));
  const remFormatted = `${Math.floor(remSec / 60)}m ${String(remSec % 60).padStart(2, '0')}s`;

  const togglePlay = () => {
    setShowSettings(false);
    setPlaying((p) => !p);
  };

  return (
    <div className={`teleprompter-stage ${mirrored ? 'mirrored' : ''}`}>
      {/* Ultra-Slim Single-Row Top Bar (Fits 320px–4K without wrapping!) */}
      <div
        style={{
          height: 50,
          padding: isMobile ? '0 10px' : '0 18px',
          background: '#141312',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexShrink: 0,
          zIndex: 165,
        }}
      >
        {/* Left: 1-Tap Play/Pause + Quiet WPM / Remaining Readout */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <button
            type="button"
            onClick={togglePlay}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              height: 34,
              padding: isMobile ? '0 12px' : '0 16px',
              borderRadius: 999,
              border: 'none',
              background: playing ? '#d4c7ff' : '#5c2832',
              color: playing ? '#191817' : '#ffffff',
              fontWeight: 650,
              fontSize: 13,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            <span>{playing ? 'Pause' : isMobile ? 'Auto-Scroll' : 'Start Auto-Scroll'}</span>
          </button>

          <span
            className="sh-tabular"
            style={{
              fontSize: 12,
              color: 'rgba(245,243,238,0.68)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {wpm} WPM{!isMobile ? ` • ${remFormatted} left` : ''}
          </span>
        </div>

        {/* Right: Instant Text Size (A- / A+) + Optional Settings Gear + Exit */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: 'rgba(255,255,255,0.08)',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.12)',
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(17, s - 2))}
              aria-label="Smaller script text"
              style={{
                background: 'transparent',
                color: '#f5f3ee',
                border: 'none',
                height: 32,
                padding: '0 9px',
                fontSize: 12.5,
                fontWeight: 650,
                cursor: 'pointer',
              }}
            >
              A−
            </button>
            <span
              style={{
                width: 1,
                height: 16,
                background: 'rgba(255,255,255,0.14)',
              }}
            />
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(58, s + 2))}
              aria-label="Larger script text"
              style={{
                background: 'transparent',
                color: '#f5f3ee',
                border: 'none',
                height: 32,
                padding: '0 9px',
                fontSize: 13.5,
                fontWeight: 650,
                cursor: 'pointer',
              }}
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-label="Teleprompter speed and controls"
            title="Speed, mirror & jump settings"
            style={{
              background: showSettings ? '#d4c7ff' : 'rgba(255,255,255,0.08)',
              color: showSettings ? '#191817' : '#f5f3ee',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 8,
              height: 32,
              padding: isMobile ? '0 9px' : '0 11px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            <Sliders size={14} />
            {!isMobile && <span>Controls</span>}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit teleprompter"
            style={{
              background: 'rgba(255,255,255,0.08)',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.22)',
              borderRadius: 8,
              height: 32,
              padding: isMobile ? '0 9px' : '0 11px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            <X size={15} />
            {!isMobile && <span>Exit</span>}
          </button>
        </div>
      </div>

      {/* Collapsible Settings Drawer (Tucked Away by Default so Screen Is Pure Script!) */}
      {showSettings && (
        <div
          className="sh-tabular"
          style={{
            padding: isMobile ? '12px 14px' : '12px 20px',
            background: '#1b1a18',
            borderBottom: '1px solid rgba(255,255,255,0.12)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            zIndex: 164,
            fontSize: 12.5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 210px' }}>
              <span style={{ color: 'rgba(255,255,255,0.72)', whiteSpace: 'nowrap' }}>
                Speed ({wpm} WPM):
              </span>
              <input
                type="range"
                min={60}
                max={360}
                step={5}
                value={wpm}
                onChange={(e) => setWpm(Number(e.target.value))}
                style={{ flex: 1, minWidth: 90, maxWidth: 200 }}
              />
            </label>

            <span style={{ color: '#d4c7ff', fontSize: 12 }}>
              {fontSize}px • {remFormatted} left
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div
              role="group"
              aria-label="Scroll mode"
              style={{
                display: 'inline-flex',
                padding: 2,
                borderRadius: 8,
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <button
                type="button"
                onClick={() => setMode('smooth')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                  borderRadius: 6,
                  border: 'none',
                  background: mode === 'smooth' ? '#d4c7ff' : 'transparent',
                  color: mode === 'smooth' ? '#191817' : 'rgba(255,255,255,0.78)',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <AlignJustify size={12} /> Smooth
              </button>
              <button
                type="button"
                onClick={() => setMode('sentence')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                  borderRadius: 6,
                  border: 'none',
                  background: mode === 'sentence' ? '#d4c7ff' : 'transparent',
                  color: mode === 'sentence' ? '#191817' : 'rgba(255,255,255,0.78)',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Crosshair size={12} /> Sentence
              </button>
            </div>

            <button
              type="button"
              onClick={() => scrollToSentence(activeSentenceIdx - 1, true)}
              title="Previous sentence"
              style={{
                background: 'rgba(255,255,255,0.08)',
                color: '#f2f0eb',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: 8,
                height: 30,
                padding: '0 9px',
                cursor: 'pointer',
              }}
            >
              <SkipBack size={13} />
            </button>

            <button
              type="button"
              onClick={() => scrollToSentence(activeSentenceIdx + 1, true)}
              title="Next sentence"
              style={{
                background: 'rgba(255,255,255,0.08)',
                color: '#f2f0eb',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: 8,
                height: 30,
                padding: '0 9px',
                cursor: 'pointer',
              }}
            >
              <SkipForward size={13} />
            </button>

            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                if (scrollerRef.current) {
                  floatScrollRef.current = 0;
                  scrollerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                }
                setActiveSentenceIdx(0);
                activeSentenceIdxRef.current = 0;
                setProgressPct(0);
              }}
              style={{
                background: 'rgba(255,255,255,0.08)',
                color: '#f2f0eb',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: 8,
                height: 30,
                padding: '0 10px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
              }}
            >
              <RotateCcw size={12} /> Top
            </button>

            <button
              type="button"
              onClick={() => setMirrored((m) => !m)}
              style={{
                background: mirrored ? '#d4c7ff' : 'rgba(255,255,255,0.08)',
                color: mirrored ? '#191817' : '#f2f0eb',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: 8,
                height: 30,
                padding: '0 10px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
              }}
            >
              <FlipHorizontal size={12} /> Mirror
            </button>

            {acts.length > 1 && (
              <select
                aria-label="Jump to section"
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  if (!Number.isNaN(idx)) {
                    scrollToSentence(idx, true);
                    setShowSettings(false);
                  }
                }}
                defaultValue=""
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  color: '#f2f0eb',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: 8,
                  height: 30,
                  padding: '0 10px',
                  fontSize: 12,
                  maxWidth: isMobile ? '100%' : 180,
                }}
              >
                <option value="" disabled style={{ background: '#171615' }}>
                  Jump to section...
                </option>
                {acts.map((a, i) => (
                  <option key={i} value={a.firstSentenceIdx} style={{ background: '#171615' }}>
                    {a.title}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* Subtle 2px Progress Hairline */}
      <div style={{ height: 2, background: 'rgba(255,255,255,0.07)', flexShrink: 0 }}>
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            background: '#d4c7ff',
            transition: mode === 'sentence' ? 'width 0.35s ease' : 'none',
          }}
        />
      </div>

      {/* Eye-Line Chevrons ONLY shown while Auto-Scroll is actively playing! */}
      {playing && (
        <div
          className="teleprompter-eye-markers"
          style={{ top: `${eyeRatio * 100}%` }}
          aria-hidden="true"
        >
          <span className="teleprompter-chevron-left">▸</span>
          <span className="teleprompter-chevron-right">◂</span>
        </div>
      )}

      {/* Pure Spoken Script Viewport — Effortless Thumb-Scroll & Auto-Scroll */}
      <div
        ref={scrollerRef}
        className="teleprompter-scroll-viewport"
        onScroll={handleManualScroll}
        onClick={() => {
          if (showSettings) setShowSettings(false);
        }}
        style={{
          flex: 1,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          padding: isMobile ? '22px 18px 52vh' : '36px 8vw 54vh',
        }}
      >
        <div
          ref={contentRef}
          style={{
            maxWidth: 860,
            margin: '0 auto',
            fontSize,
            lineHeight: isMobile ? 1.62 : 1.58,
            wordBreak: 'break-word',
          }}
        >
          {items.map((item) => {
            if (item.kind === 'arabic') {
              const isActive = item.sentenceIdx === activeSentenceIdx;
              const isPast = item.sentenceIdx < activeSentenceIdx;
              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    sentenceRefs.current[item.sentenceIdx] = el;
                  }}
                  onClick={() => {
                    if (playing) scrollToSentence(item.sentenceIdx, true);
                  }}
                  style={{
                    direction: 'rtl',
                    textAlign: 'right',
                    fontFamily: "'Amiri', serif",
                    fontSize: '1.22em',
                    color: '#4ade9b',
                    margin: '0.65em 0',
                    cursor: playing ? 'pointer' : 'text',
                    opacity: !playing ? 1 : isActive ? 1 : isPast ? 0.45 : 0.78,
                    transition: 'opacity 0.2s ease',
                  }}
                >
                  {item.text}
                </div>
              );
            }

            return (
              <p
                key={item.id}
                style={{
                  margin: '0 0 0.9em',
                  fontStyle: item.kind === 'blockquote' ? 'italic' : 'normal',
                  borderLeft:
                    item.kind === 'blockquote' ? '3px solid rgba(212, 199, 255, 0.42)' : 'none',
                  paddingLeft: item.kind === 'blockquote' ? '0.55em' : 0,
                }}
              >
                {item.sentences.map((seg) => {
                  const isActive = playing && seg.sentenceIdx === activeSentenceIdx;
                  const isNext = playing && seg.sentenceIdx === activeSentenceIdx + 1;
                  const isPast = playing && seg.sentenceIdx < activeSentenceIdx;
                  return (
                    <span
                      key={seg.sentenceIdx}
                      ref={(el) => {
                        sentenceRefs.current[seg.sentenceIdx] = el;
                      }}
                      onClick={() => {
                        if (playing) scrollToSentence(seg.sentenceIdx, true);
                      }}
                      style={{
                        cursor: playing ? 'pointer' : 'text',
                        borderRadius: 6,
                        padding: isActive ? '2px 4px' : undefined,
                        background: isActive ? 'rgba(212, 199, 255, 0.16)' : 'transparent',
                        color: !playing
                          ? '#f5f3ee'
                          : isActive
                          ? '#ffffff'
                          : isPast
                          ? 'rgba(245, 243, 238, 0.46)'
                          : isNext
                          ? 'rgba(245, 243, 238, 0.88)'
                          : 'rgba(245, 243, 238, 0.72)',
                        transition: 'color 0.2s ease, background-color 0.2s ease',
                      }}
                    >
                      {seg.runs.map((r, rIdx) => (
                        <span
                          key={rIdx}
                          style={{
                            fontWeight: r.bold ? 700 : 460,
                            fontStyle: r.italic ? 'italic' : undefined,
                          }}
                        >
                          {r.text}
                        </span>
                      ))}{' '}
                    </span>
                  );
                })}
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}
