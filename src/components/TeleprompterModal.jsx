import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  FlipHorizontal,
  X,
  Minus,
  Plus,
  SkipBack,
  SkipForward,
  AlignJustify,
  Crosshair,
} from 'lucide-react';

const APPENDIX_RE =
  /^(?:REFERENCES|PRIMARY\s+SOURCES|FACT[\-\s]?CHECK|APPENDIX|SOURCES|METADATA|FORENSIC\s+MEDIA|SEO\s*&\s*PACKAGING|PRODUCTION\s+NOTES|BIBLIOGRAPHY|CASE\s+DOSSIER|B[\-\s]?ROLL)/i;

/**
 * Splits a block's rich inline runs into sentence segments while preserving
 * bold/italic formatting so each sentence can be individually tracked, highlighted,
 * clicked, and paced accurately by exact word count.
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

  // Sentence end regex: ., !, ?, …, ؟ followed by optional closing quote and whitespace/end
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
      // Avoid splitting common abbreviations like Dr., Mr., St., vs., No., etc.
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
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState('smooth'); // 'smooth' | 'sentence'
  const [wpm, setWpm] = useState(160);
  const [fontSize, setFontSize] = useState(36);
  const [mirrored, setMirrored] = useState(false);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(0);
  const [progressPct, setProgressPct] = useState(0);

  const scrollerRef = useRef(null);
  const contentRef = useRef(null);
  const sentenceRefs = useRef([]);
  const floatScrollRef = useRef(0);
  const isProgrammaticScrollRef = useRef(false);
  const activeSentenceIdxRef = useRef(0);

  // Build flat list of display items & indexed trackable sentences
  const { items, sentences, acts } = useMemo(() => {
    const outItems = [];
    const outSentences = [];
    const outActs = [];
    let inAppendix = false;

    for (const blk of script?.blocks || []) {
      if (blk.type === 'section_heading') {
        const clean = (blk.cleanHeading || blk.text || '').trim();
        if (APPENDIX_RE.test(clean)) {
          inAppendix = true;
          continue;
        }
        outActs.push({
          title: clean,
          firstSentenceIdx: outSentences.length,
        });
        outItems.push({ kind: 'heading', id: blk.id, text: clean });
        continue;
      }
      if (inAppendix) continue;

      if (blk.type === 'arabic_quote') {
        const sIdx = outSentences.length;
        const words = Math.max((blk.text || '').trim().split(/\s+/).length, 4);
        outSentences.push({ idx: sIdx, words, text: blk.text });
        outItems.push({ kind: 'arabic', id: blk.id, text: blk.text, sentenceIdx: sIdx });
      } else if (blk.type === 'ref_callout') {
        outItems.push({ kind: 'ref', id: blk.id, text: blk.text });
      } else if (blk.type === 'paragraph' || blk.type === 'blockquote') {
        const segs = splitBlockIntoSentences(blk);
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

  // Helper: align any sentence cleanly to the exact fixed 36vh eye-line markers (▸ ◂)
  const scrollToSentence = useCallback((idx, smooth = true) => {
    const clamped = Math.max(0, Math.min(sentences.length - 1, idx));
    setActiveSentenceIdx(clamped);
    activeSentenceIdxRef.current = clamped;

    const scroller = scrollerRef.current;
    const node = sentenceRefs.current[clamped];
    if (!scroller || !node) return;

    const nodeRect = node.getBoundingClientRect();
    const eyeLineY = window.innerHeight * 0.36;
    const lineHalf = Math.min(nodeRect.height, fontSize * 1.58) * 0.5;
    const targetTop = Math.max(0, scroller.scrollTop + (nodeRect.top + lineHalf - eyeLineY));

    floatScrollRef.current = targetTop;
    isProgrammaticScrollRef.current = true;
    scroller.scrollTo({ top: targetTop, behavior: smooth ? 'smooth' : 'auto' });
    setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, smooth ? 360 : 40);

    const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
    setProgressPct(Math.min(100, (targetTop / maxScroll) * 100));
  }, [sentences.length, fontSize]);

  // On initial mount, align sentence #0 dead-center onto the ▸ ◂ eye-line markers!
  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToSentence(0, false);
    }, 60);
    return () => clearTimeout(timer);
  }, [scrollToSentence]);

  // Find whichever sentence is currently aligned with the 36vh eye-line markers
  const detectSentenceAtEyeLine = useCallback(() => {
    if (sentences.length === 0) return 0;
    const eyeY = window.innerHeight * 0.36;

    // Binary search around current index for O(log N) speed even on 500-sentence scripts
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
  }, [sentences.length]);

  // Keyboard shortcuts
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
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, scrollToSentence]);

  // =========================================================================
  // ENGINE A: SMOOTH SCROLL MODE (Floating-point sub-pixel accumulator!)
  // Dynamically calibrated to true rendered pixel height vs spoken word count
  // so 160 WPM scrolls at genuine 160 WPM at ANY font size & ANY refresh rate!
  // =========================================================================
  useEffect(() => {
    if (!playing || mode !== 'smooth') return undefined;

    const scroller = scrollerRef.current;
    if (!scroller) return undefined;

    // Sync float accumulator from current DOM scroll position when starting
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

      // Measure actual rendered script text height (excluding top/bottom viewport padding)
      const textHeightPx = Math.max(300, contentEl.scrollHeight);
      // Exact total reading duration at chosen WPM: (words / wpm) * 60 seconds
      const totalDurationSec = Math.max(5, (totalSpokenWords / Math.max(wpm, 40)) * 60);
      // True WPM-calibrated pixels/sec with responsive floor for crisp natural reading motion
      const basePxPerSec = Math.max(
        textHeightPx / totalDurationSec,
        (wpm / 60) * (fontSize * 0.28)
      );

      // Local density fine-tuning: adapt smoothly to active sentence height
      let effectivePxPerSec = basePxPerSec;
      const curNode = sentenceRefs.current[activeSentenceIdxRef.current];
      const curSent = sentences[activeSentenceIdxRef.current];
      if (curNode && curSent && curSent.words > 0) {
        const sentRect = curNode.getBoundingClientRect();
        if (sentRect.height > 8) {
          const sentDurationSec = (curSent.words / Math.max(wpm, 40)) * 60;
          const localPxPerSec = sentRect.height / Math.max(0.4, sentDurationSec);
          effectivePxPerSec = Math.max(basePxPerSec * 0.75, basePxPerSec * 0.55 + localPxPerSec * 0.45);
        }
      }

      // Accumulate in floating point (FIXES integer scrollTop truncation bug on 60–240Hz screens!)
      const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
      floatScrollRef.current = Math.min(maxScroll, floatScrollRef.current + effectivePxPerSec * dt);
      el.scrollTop = floatScrollRef.current;

      // Update active sentence spotlight & progress bar smoothly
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

  // =========================================================================
  // ENGINE B: SENTENCE LOCK MODE (Advances strictly sentence-by-sentence!)
  // Holds each sentence on the eye-line for its exact (words / WPM) reading duration,
  // then glides the next sentence directly onto the eye-line!
  // =========================================================================
  useEffect(() => {
    if (!playing || mode !== 'sentence') return undefined;
    const curSent = sentences[activeSentenceIdx];
    if (!curSent) {
      setPlaying(false);
      return undefined;
    }

    // Exact duration in ms for reading this sentence at chosen WPM (+ 250ms natural breath pause)
    const durationMs = Math.max(700, Math.round((curSent.words / Math.max(wpm, 40)) * 60000) + 220);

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
    // Ignore sub-pixel scroll events fired asynchronously by our own rAF loop so we never wipe out fractional progress!
    if (isProgrammaticScrollRef.current) return;
    if (Math.abs(el.scrollTop - floatScrollRef.current) <= 2.5) return;

    floatScrollRef.current = el.scrollTop;
    const maxS = Math.max(1, el.scrollHeight - el.clientHeight);
    setProgressPct(Math.min(100, (el.scrollTop / maxS) * 100));
    const eyeIdx = detectSentenceAtEyeLine();
    if (eyeIdx !== activeSentenceIdxRef.current) {
      activeSentenceIdxRef.current = eyeIdx;
      setActiveSentenceIdx(eyeIdx);
    }
  };

  // Accurate remaining time based on remaining words from active sentence onward
  const remainingWords = useMemo(() => {
    let sum = 0;
    for (let i = activeSentenceIdx; i < sentences.length; i++) {
      sum += sentences[i].words;
    }
    return sum;
  }, [activeSentenceIdx, sentences]);

  const remSec = Math.max(0, Math.round((remainingWords / Math.max(wpm, 1)) * 60));
  const remFormatted = `${Math.floor(remSec / 60)}m ${String(remSec % 60).padStart(2, '0')}s`;

  return (
    <div className={`teleprompter-stage ${mirrored ? 'mirrored' : ''}`}>
      {/* Top Studio Control Bar */}
      <div
        style={{
          padding: '10px 20px',
          background: '#171615',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          zIndex: 165,
        }}
      >
        {/* Left Controls: Play/Pause, Prev/Next Sentence, Reset */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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
              fontWeight: 650,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
            <span>{playing ? 'Pause (Space)' : 'Start Prompter (Space)'}</span>
          </button>

          <div style={{ display: 'inline-flex', gap: 3 }}>
            <button
              type="button"
              onClick={() => scrollToSentence(activeSentenceIdx - 1, true)}
              title="Previous sentence (Left Arrow)"
              style={{
                background: 'rgba(255,255,255,0.08)',
                color: '#f2f0eb',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: 8,
                padding: '7px 9px',
                cursor: 'pointer',
              }}
            >
              <SkipBack size={14} />
            </button>
            <button
              type="button"
              onClick={() => scrollToSentence(activeSentenceIdx + 1, true)}
              title="Next sentence (Right Arrow)"
              style={{
                background: 'rgba(255,255,255,0.08)',
                color: '#f2f0eb',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: 8,
                padding: '7px 9px',
                cursor: 'pointer',
              }}
            >
              <SkipForward size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              scrollToSentence(0, false);
            }}
            style={{
              background: 'rgba(255,255,255,0.08)',
              color: '#f2f0eb',
              border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: 8,
              padding: '7px 11px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12.5,
            }}
          >
            <RotateCcw size={13} /> Reset
          </button>

          {/* Scroll Mode Toggle: Continuous Smooth Scroll vs Sentence-by-Sentence Lock */}
          <div
            role="group"
            aria-label="Teleprompter scroll mode"
            style={{
              display: 'inline-flex',
              padding: 3,
              borderRadius: 8,
              background: 'rgba(255,255,255,0.07)',
              border: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            <button
              type="button"
              onClick={() => setMode('smooth')}
              title="Continuous silky scroll calibrated to exact WPM"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 6,
                border: 'none',
                background: mode === 'smooth' ? '#d4c7ff' : 'transparent',
                color: mode === 'smooth' ? '#191817' : 'rgba(255,255,255,0.75)',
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
              title="Locks onto each sentence and steps forward automatically by word count"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 6,
                border: 'none',
                background: mode === 'sentence' ? '#d4c7ff' : 'transparent',
                color: mode === 'sentence' ? '#191817' : 'rgba(255,255,255,0.75)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Crosshair size={12} /> Sentence Lock
            </button>
          </div>
        </div>

        {/* Right Controls: Jump to Act, WPM Speed, Type Size, Mirror, Remaining, Exit */}
        <div className="sh-tabular" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          {acts.length > 1 && (
            <select
              aria-label="Jump to section"
              onChange={(e) => {
                const idx = Number(e.target.value);
                if (!Number.isNaN(idx)) scrollToSentence(idx, true);
              }}
              defaultValue=""
              style={{
                background: 'rgba(255,255,255,0.08)',
                color: '#f2f0eb',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: 8,
                padding: '6px 10px',
                fontSize: 12.5,
                maxWidth: 165,
              }}
            >
              <option value="" disabled style={{ background: '#171615' }}>
                Jump to act...
              </option>
              {acts.map((a, i) => (
                <option key={i} value={a.firstSentenceIdx} style={{ background: '#171615' }}>
                  {a.title}
                </option>
              ))}
            </select>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>Speed:</span>
            <input
              type="range"
              min={60}
              max={360}
              step={5}
              value={wpm}
              onChange={(e) => setWpm(Number(e.target.value))}
              style={{ width: 105 }}
            />
            <strong style={{ minWidth: 64 }}>{wpm} WPM</strong>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5 }}>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(22, s - 4))}
              aria-label="Decrease text size"
              style={{
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                padding: '4px 7px',
                cursor: 'pointer',
              }}
            >
              <Minus size={13} />
            </button>
            <strong>{fontSize}px</strong>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(62, s + 4))}
              aria-label="Increase text size"
              style={{
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                padding: '4px 7px',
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
              padding: '6px 10px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12.5,
            }}
          >
            <FlipHorizontal size={13} /> Mirror
          </button>

          <span style={{ fontSize: 12.5, color: '#d4c7ff' }}>
            {activeSentenceIdx + 1}/{sentences.length} • {remFormatted}
          </span>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: 8,
              padding: '6px 11px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 12.5,
            }}
          >
            <X size={14} /> Exit
          </button>
        </div>
      </div>

      {/* Progress Hairline */}
      <div style={{ height: 3, background: 'rgba(255,255,255,0.08)' }}>
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            background: '#d4c7ff',
            transition: mode === 'sentence' ? 'width 0.35s ease' : 'none',
          }}
        />
      </div>

      {/* Clean Left & Right Eye-Line Markers (Never cuts across letters!) */}
      <div className="teleprompter-eye-markers" aria-hidden="true">
        <span className="teleprompter-chevron-left">▸</span>
        <span className="teleprompter-chevron-right">◂</span>
      </div>

      {/* Scrolling Teleprompter Viewport */}
      <div
        ref={scrollerRef}
        className="teleprompter-scroll-viewport"
        onScroll={handleManualScroll}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '34vh 8vw 58vh',
        }}
      >
        <div ref={contentRef} style={{ maxWidth: 920, margin: '0 auto', fontSize, lineHeight: 1.58 }}>
          <div style={{ fontSize: '0.48em', color: '#d4c7ff', marginBottom: 16, letterSpacing: '0.07em', opacity: 0.78 }}>
            {script?.title} — Click any sentence to jump • Space to Play/Pause • ↑↓ WPM • ←→ Sentence
          </div>

          {items.map((item) => {
            if (item.kind === 'heading') {
              return (
                <div
                  key={item.id}
                  style={{
                    margin: '1.15em 0 0.55em',
                    padding: '8px 16px',
                    borderRadius: 10,
                    background: 'rgba(212, 199, 255, 0.14)',
                    color: '#d4c7ff',
                    fontSize: '0.62em',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  }}
                >
                  {item.text}
                </div>
              );
            }

            if (item.kind === 'ref') {
              return (
                <div
                  key={item.id}
                  style={{
                    fontSize: '0.5em',
                    color: '#eab965',
                    margin: '0.15em 0 0.9em',
                    fontWeight: 600,
                    opacity: 0.9,
                  }}
                >
                  {item.text}
                </div>
              );
            }

            if (item.kind === 'arabic') {
              const isActive = item.sentenceIdx === activeSentenceIdx;
              const isPast = item.sentenceIdx < activeSentenceIdx;
              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    sentenceRefs.current[item.sentenceIdx] = el;
                  }}
                  onClick={() => scrollToSentence(item.sentenceIdx, true)}
                  style={{
                    direction: 'rtl',
                    textAlign: 'right',
                    fontFamily: "'Amiri', serif",
                    fontSize: '1.22em',
                    color: '#4ade9b',
                    margin: '0.6em 0',
                    cursor: 'pointer',
                    opacity: isActive ? 1 : isPast ? 0.35 : 0.65,
                    transition: 'opacity 0.22s ease',
                  }}
                >
                  {item.text}
                </div>
              );
            }

            // Paragraph or Blockquote rendered with individually trackable, clickable sentences!
            return (
              <p
                key={item.id}
                style={{
                  margin: '0 0 0.85em',
                  fontStyle: item.kind === 'blockquote' ? 'italic' : 'normal',
                  borderLeft: item.kind === 'blockquote' ? '4px solid rgba(212, 199, 255, 0.45)' : 'none',
                  paddingLeft: item.kind === 'blockquote' ? '0.55em' : 0,
                }}
              >
                {item.sentences.map((seg) => {
                  const isActive = seg.sentenceIdx === activeSentenceIdx;
                  const isNext = seg.sentenceIdx === activeSentenceIdx + 1;
                  const isPast = seg.sentenceIdx < activeSentenceIdx;
                  return (
                    <span
                      key={seg.sentenceIdx}
                      ref={(el) => {
                        sentenceRefs.current[seg.sentenceIdx] = el;
                      }}
                      onClick={() => scrollToSentence(seg.sentenceIdx, true)}
                      style={{
                        cursor: 'pointer',
                        borderRadius: 6,
                        padding: isActive ? '2px 4px' : undefined,
                        background: isActive ? 'rgba(212, 199, 255, 0.16)' : 'transparent',
                        color: isActive
                          ? '#ffffff'
                          : isPast
                          ? 'rgba(245, 243, 238, 0.32)'
                          : isNext
                          ? 'rgba(245, 243, 238, 0.78)'
                          : 'rgba(245, 243, 238, 0.56)',
                        transition: 'color 0.22s ease, background-color 0.22s ease',
                      }}
                    >
                      {seg.runs.map((r, rIdx) => (
                        <span
                          key={rIdx}
                          style={{
                            fontWeight: r.bold ? 750 : 460,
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
