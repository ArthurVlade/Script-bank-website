import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  Plus,
  Trash2,
  Scissors,
  Check,
  X,
  ExternalLink,
  BookMarked,
  Film,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

const INLINE_CITATION_REGEX =
  /(\(\s*(?:Qur['’]?an\s*[-—:,]?\s*)?(?:Surah|Sura|Surat)\s+[A-Za-z'’\-]+(?:\s+[A-Za-z'’\-]+){0,3}[,\s]+\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?\s*\)|(?:Surah|Sura|Surat)\s+[A-Za-z'’\-]+(?:\s+[A-Za-z'’\-]+){0,3}\s*(?:\(\s*\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?\s*\)|,\s*\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?)|(?:Sahih\s+al-Bukhari|Sahih\s+Muslim|Sunan\s+Abi\s+Dawud|Jami['’]?\s+at-Tirmidhi|Sunan\s+an-Nasa['’]?i|Sunan\s+Ibn\s+Majah|Musnad\s+Ahmad)\s*(?:\(\s*(?:Hadith\s+)?\d{1,5}(?:[-–&,;\s]+\d{1,5})*\s*\)|,\s*(?:[Hh]adith\s+)?\d{1,5}(?:[-–&,;\s]+\d{1,5})*))/gi;

const APPENDIX_HEADING_RE =
  /^(?:VERIFIED\s+(?:REFERENCES|SOURCES)|REFERENCES|PRIMARY\s+SOURCES|FACT[\-\s]?CHECK|APPENDIX|SOURCES|METADATA|FORENSIC\s+MEDIA|SEO\s*&\s*PACKAGING|PRODUCTION\s+NOTES|BIBLIOGRAPHY|CASE\s+DOSSIER|B[\-\s]?ROLL|PACKAGING\s+SNAPSHOT|YOUTUBE\s+PACKAGING)/i;

function renderTextWithCitations(text, highlightCitations) {
  if (!highlightCitations || !text) return text;
  const parts = text.split(INLINE_CITATION_REGEX);
  if (parts.length === 1) return text;
  return parts.map((seg, i) => {
    if (i % 2 === 1) {
      return (
        <span
          key={i}
          style={{
            color: 'var(--script-emerald)',
            fontWeight: 650,
            background: 'var(--script-emerald-tint)',
            padding: '1px 5px',
            borderRadius: 4,
          }}
        >
          {seg}
        </span>
      );
    }
    return seg;
  });
}

export function RichRuns({ runs, fallbackText = '', activeStyle = 'original', highlightCitations = true }) {
  const effective = runs && runs.length > 0 ? runs : [{ text: fallbackText }];

  return (
    <>
      {effective.map((r, idx) => {
        const txt = r.text || '';
        if (!txt) return null;

        const style = {};
        if (r.bold) style.fontWeight = 680;
        if (r.italic) style.fontStyle = 'italic';
        if (r.underline) style.textDecoration = 'underline';
        if (r.strike) style.textDecoration = (style.textDecoration ? `${style.textDecoration} ` : '') + 'line-through';

        if (r.rtl) {
          style.fontFamily = "'Amiri', 'Traditional Arabic', serif";
          style.fontSize = '1.28em';
          style.color = 'var(--script-emerald)';
          style.direction = 'rtl';
        } else if (activeStyle === 'original' && r.color && !['1A2026', '1E242B', '000000'].includes(r.color)) {
          style.color = `#${r.color}`;
        }

        if (r.href) {
          return (
            <a
              key={idx}
              href={r.href}
              target="_blank"
              rel="noopener noreferrer"
              className="sh-link"
              style={{ ...style, display: 'inline' }}
            >
              {txt} <ExternalLink size={12} style={{ verticalAlign: 'middle', display: 'inline' }} />
            </a>
          );
        }

        return (
          <span key={idx} style={style}>
            {renderTextWithCitations(txt, highlightCitations && !r.rtl)}
          </span>
        );
      })}
    </>
  );
}

export default function ScriptRenderer({
  script,
  activeStyle,
  readerPrefs,
  editMode,
  simpleMode = false,
  highlightedBlockId,
  onSaveScriptPatch,
  onSplitAtBlock,
}) {
  const [editingBlockId, setEditingBlockId] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [draftType, setDraftType] = useState('paragraph');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [metaExpanded, setMetaExpanded] = useState(
    readerPrefs?.showMetadataSheet !== undefined ? readerPrefs.showMetadataSheet : !simpleMode
  );

  useEffect(() => {
    if (readerPrefs?.showMetadataSheet !== undefined) {
      setMetaExpanded(readerPrefs.showMetadataSheet);
    } else {
      setMetaExpanded(!simpleMode);
    }
  }, [simpleMode, readerPrefs?.showMetadataSheet]);

  const effectiveTheme =
    readerPrefs?.accentOverride && readerPrefs.accentOverride !== 'auto'
      ? readerPrefs.accentOverride
      : script?.nativeTheme || 'history';

  const themeVars = useMemo(() => {
    if (effectiveTheme === 'adnan') {
      return {
        '--theme-accent-main': 'var(--script-emerald)',
        '--theme-accent-tint': 'var(--script-emerald-tint)',
      };
    }
    if (effectiveTheme === 'crime') {
      return {
        '--theme-accent-main': 'var(--script-crimson)',
        '--theme-accent-tint': 'var(--script-crimson-tint)',
      };
    }
    if (effectiveTheme === 'medicine') {
      return {
        '--theme-accent-main': 'var(--script-medicine)',
        '--theme-accent-tint': 'var(--script-medicine-tint)',
      };
    }
    if (effectiveTheme === 'future') {
      return {
        '--theme-accent-main': 'var(--script-future)',
        '--theme-accent-tint': 'var(--script-future-tint)',
      };
    }
    if (effectiveTheme === 'wine') {
      return {
        '--theme-accent-main': 'var(--bg-wine)',
        '--theme-accent-tint': 'var(--bg-lilac-soft)',
      };
    }
    if (effectiveTheme === 'violet') {
      return {
        '--theme-accent-main': 'var(--text-link)',
        '--theme-accent-tint': 'var(--bg-lilac-soft)',
      };
    }
    return {
      '--theme-accent-main': 'var(--script-navy)',
      '--theme-accent-tint': 'var(--script-navy-tint)',
    };
  }, [effectiveTheme]);

  const fontOverrideStyle = useMemo(() => {
    const ff = readerPrefs?.fontFamily;
    if (!ff || ff === 'auto') return undefined;
    if (ff === 'serif') return "'Source Serif 4', Georgia, serif";
    if (ff === 'sans') return "'Inter', ui-sans-serif, system-ui, sans-serif";
    if (ff === 'georgia') return "Georgia, 'Times New Roman', serif";
    if (ff === 'mono') return "'Courier Prime', 'Courier New', monospace";
    return undefined;
  }, [readerPrefs?.fontFamily]);

  const blocks = script?.blocks || [];
  const isPureTeleprompter = activeStyle === 'teleprompter' && !editMode;
  const showCues = activeStyle === 'teleprompter' ? false : readerPrefs.showCues;
  const effectiveHighlightCitations = isPureTeleprompter ? false : readerPrefs.highlightCitations;

  // Filter blocks cleanly so Teleprompter style renders ONLY pure spoken script (zero tables, cues, ref bars, headings, or appendices)
  const visibleBlocks = useMemo(() => {
    if (!isPureTeleprompter) {
      return blocks.map((blk, idx) => ({ blk, idx }));
    }
    const out = [];
    let inAppendix = false;
    blocks.forEach((blk, idx) => {
      if (blk.type === 'section_heading' || blk.type === 'sub_heading') {
        const clean = (blk.cleanHeading || blk.text || '').trim();
        if (APPENDIX_HEADING_RE.test(clean)) {
          inAppendix = true;
        }
        return;
      }
      if (inAppendix) return;
      if (
        blk.type === 'paragraph' ||
        blk.type === 'blockquote' ||
        blk.type === 'arabic_quote' ||
        blk.type === 'list_item'
      ) {
        out.push({ blk, idx });
      }
    });
    return out;
  }, [blocks, isPureTeleprompter]);

  const startEditBlock = (blk) => {
    setEditingBlockId(blk.id);
    setDraftText(blk.text || '');
    setDraftType(blk.type || 'paragraph');
  };

  const commitBlockEdit = async (blkIndex) => {
    const nextBlocks = blocks.map((b, i) => {
      if (i !== blkIndex) return b;
      return {
        ...b,
        type: draftType,
        text: draftText,
        textEditedDirectly: true,
      };
    });
    setEditingBlockId(null);
    await onSaveScriptPatch({
      blocks: nextBlocks,
      reason: `Edited ${draftType.replace('_', ' ')} block #${blkIndex + 1}`,
      actionType: 'edit_block',
    });
  };

  const insertBlockBelow = async (blkIndex) => {
    const newBlk = {
      id: `blk_${Math.random().toString(36).slice(2, 10)}`,
      type: 'paragraph',
      text: 'New spoken narration paragraph...',
      runs: [{ text: 'New spoken narration paragraph...' }],
    };
    const nextBlocks = [...blocks.slice(0, blkIndex + 1), newBlk, ...blocks.slice(blkIndex + 1)];
    await onSaveScriptPatch({
      blocks: nextBlocks,
      reason: `Inserted new paragraph after block #${blkIndex + 1}`,
      actionType: 'insert_block',
    });
    startEditBlock(newBlk);
  };

  const deleteBlock = async (blkIndex) => {
    if (blocks.length <= 1) return;
    const removed = blocks[blkIndex];
    const nextBlocks = blocks.filter((_, i) => i !== blkIndex);
    await onSaveScriptPatch({
      blocks: nextBlocks,
      reason: `Removed ${removed.type.replace('_', ' ')} block #${blkIndex + 1}`,
      actionType: 'delete_block',
    });
  };

  const commitTitleEdit = async () => {
    if (!titleDraft.trim() || titleDraft.trim() === script.title) {
      setEditingTitle(false);
      return;
    }
    setEditingTitle(false);
    await onSaveScriptPatch({
      title: titleDraft.trim(),
      reason: `Renamed script title to "${titleDraft.trim()}"`,
      actionType: 'rename_title',
    });
  };

  // Precompute Two-Column A/V rows cleanly from Canonical AST without mutating anything!
  const avRows = useMemo(() => {
    if (activeStyle !== 'av_two_column') return [];
    const rows = [];
    let pendingCues = [];
    let cumWords = 0;

    blocks.forEach((blk, idx) => {
      const btype = blk.type;
      const txt = blk.text || '';
      if (btype === 'production_cue' || btype === 'ref_callout') {
        pendingCues.push(blk);
      } else if (btype === 'section_heading') {
        rows.push({ kind: 'section', block: blk, blockIdx: idx, cues: [], startWords: cumWords });
        pendingCues = [];
      } else if (btype === 'data_table') {
        rows.push({ kind: 'full_table', block: blk, blockIdx: idx, cues: pendingCues, startWords: cumWords });
        pendingCues = [];
      } else if (btype !== 'divider') {
        const wc = (txt.match(/[A-Za-z0-9'\u2019\-]+/g) || []).length;
        rows.push({ kind: 'pair', block: blk, blockIdx: idx, cues: [...pendingCues], startWords: cumWords });
        pendingCues = [];
        cumWords += wc;
      }
    });
    return rows;
  }, [activeStyle, blocks]);

  let paragraphNumber = 0;

  return (
    <div
      className={`script-sheet script-style-${activeStyle}`}
      style={{
        ...themeVars,
        fontFamily: fontOverrideStyle,
        '--reader-font-size': `${readerPrefs.fontSize}px`,
        '--reader-line-height': readerPrefs.lineHeight,
        '--reader-max-width': activeStyle === 'av_two_column' ? '1040px' : `${readerPrefs.maxWidth}px`,
      }}
    >
      {/* Kicker Eyebrow — hidden in pure Teleprompter mode for zero distraction */}
      {!isPureTeleprompter && (
        <div
          style={{
            fontFamily: "'Inter', sans-serif",
            fontSize: 11.5,
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: effectiveTheme === 'adnan' ? 'var(--script-gold)' : 'var(--theme-accent-main)',
            marginBottom: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span>
            {script.kicker ||
              `DOCUMENTARY SCRIPT • ${activeStyle.toUpperCase().replace(/_/g, ' ')}`}
          </span>
          {!simpleMode && (
            <span className="sh-tabular" style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
              Tab #{String(script.num || 1).padStart(2, '0')} • AST {script.integrityHash?.slice(0, 8)}
            </span>
          )}
        </div>
      )}

      {/* Script Main Title */}
      {editingTitle ? (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 18 }}>
          <input
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && commitTitleEdit()}
            autoFocus
            style={{
              flex: 1,
              fontSize: 24,
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid var(--text-link)',
              background: 'var(--bg-canvas)',
              color: 'var(--text-primary)',
              fontFamily: 'inherit',
            }}
          />
          <button type="button" className="sh-btn-wine sh-btn-wine-sm" onClick={commitTitleEdit}>
            <Check size={14} /> Save
          </button>
          <button type="button" className="sh-btn-outline" onClick={() => setEditingTitle(false)}>
            <X size={14} />
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            paddingBottom: 16,
            marginBottom: 20,
            borderBottom: '2px solid var(--theme-accent-main)',
          }}
        >
          <h1
            className="sh-heading-sm"
            style={{
              fontSize: 'clamp(24px, 2.8vw, 34px)',
              lineHeight: 1.15,
              color: activeStyle === 'editorial' ? 'var(--text-primary)' : 'var(--theme-accent-main)',
            }}
          >
            {script.title}
          </h1>
          {editMode && (
            <button
              type="button"
              className="sh-btn-outline"
              onClick={() => {
                setTitleDraft(script.title);
                setEditingTitle(true);
              }}
            >
              <Edit3 size={13} /> Rename
            </button>
          )}
        </div>
      )}

      {/* Collapsible Studio Metadata Table */}
      {script.metaRows && script.metaRows.length > 0 && activeStyle !== 'teleprompter' && (
        <div
          style={{
            marginBottom: 28,
            borderRadius: 12,
            border: '1px solid var(--border-hairline)',
            overflow: 'hidden',
            fontFamily: "'Inter', sans-serif",
          }}
        >
          <button
            type="button"
            onClick={() => setMetaExpanded((v) => !v)}
            style={{
              width: '100%',
              padding: '10px 16px',
              background: 'var(--bg-card-alt)',
              border: 'none',
              borderBottom: metaExpanded ? '1px solid var(--border-hairline)' : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              color: 'var(--text-primary)',
              fontSize: 12.5,
              fontWeight: 650,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            <span>Production Metadata &amp; Calibration Sheet ({script.metaRows.length} fields)</span>
            {metaExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>

          {metaExpanded && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr' }}>
              {script.metaRows.map(([k, v], mIdx) => (
                <div
                  key={`${k}_${mIdx}`}
                  className="sc-meta-row"
                  style={{
                    borderBottom:
                      mIdx < script.metaRows.length - 1 ? '1px solid var(--border-hairline)' : 'none',
                    fontSize: 13,
                  }}
                >
                  <div
                    className="sc-meta-key"
                    style={{
                      padding: '8px 14px',
                      background: 'var(--theme-accent-tint)',
                      fontWeight: 600,
                      color: 'var(--theme-accent-main)',
                    }}
                  >
                    {k}
                  </div>
                  <div className="sc-meta-val" style={{ padding: '8px 14px', background: 'var(--bg-card)', wordBreak: 'break-word' }}>{v}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          TWO-COLUMN A/V PRODUCTION LAYOUT
         ==================================================================== */}
      {activeStyle === 'av_two_column' ? (
        <div style={{ border: '1px solid var(--border-hairline)', borderRadius: 10, overflow: 'hidden' }}>
          <div className="av-grid-header">
            <div style={{ padding: '10px 16px', borderRight: '1px solid rgba(255,255,255,0.2)' }}>
              Timecode • Visual / Editor Cues
            </div>
            <div style={{ padding: '10px 20px' }}>Audio • Spoken Narration</div>
          </div>

          {avRows.map((row) => {
            const blk = row.block;
            const sec = Math.round((row.startWords / 175) * 60);
            const tc = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

            if (row.kind === 'section') {
              return (
                <div
                  key={blk.id}
                  id={blk.id}
                  style={{
                    padding: '12px 18px',
                    background: 'var(--theme-accent-tint)',
                    color: 'var(--theme-accent-main)',
                    fontWeight: 700,
                    fontFamily: "'Inter', sans-serif",
                    fontSize: 14,
                    borderBottom: '1px solid var(--border-hairline)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>{blk.cleanHeading || blk.text}</span>
                  <span className="sh-tabular" style={{ fontSize: 12, opacity: 0.8 }}>
                    Starts @ {tc}
                  </span>
                </div>
              );
            }

            if (row.kind === 'full_table') {
              return (
                <div key={blk.id} id={blk.id} style={{ padding: 16, borderBottom: '1px solid var(--border-hairline)' }}>
                  {renderDataTable(blk, activeStyle, readerPrefs.highlightCitations)}
                </div>
              );
            }

            return (
              <div key={blk.id} id={blk.id} className="av-grid-row">
                <div className="av-cell-left">
                  <div
                    className="sh-tabular"
                    style={{
                      display: 'inline-block',
                      padding: '2px 7px',
                      borderRadius: 4,
                      background: 'var(--bg-lilac-soft)',
                      color: 'var(--text-link)',
                      fontWeight: 700,
                      fontSize: 11.5,
                      marginBottom: 8,
                    }}
                  >
                    {tc}
                  </div>
                  {row.cues.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {row.cues.map((c) => (
                        <div
                          key={c.id}
                          style={{
                            padding: '7px 9px',
                            borderRadius: 6,
                            background:
                              c.type === 'ref_callout' ? 'var(--script-gold-tint)' : 'var(--bg-card)',
                            border: '1px solid var(--border-hairline)',
                            fontSize: 12,
                            lineHeight: 1.4,
                          }}
                        >
                          {c.text}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>Cont. narration</div>
                  )}
                </div>

                <div className="av-cell-right">
                  {blk.type === 'arabic_quote' ? (
                    <div className="sc-arabic-quote" style={{ margin: 0 }}>
                      {blk.text}
                    </div>
                  ) : blk.type === 'blockquote' ? (
                    <blockquote className="sc-blockquote" style={{ margin: 0 }}>
                      <RichRuns
                        runs={blk.runs}
                        fallbackText={blk.text}
                        activeStyle={activeStyle}
                        highlightCitations={effectiveHighlightCitations}
                      />
                    </blockquote>
                  ) : (
                    <div style={{ margin: 0 }}>
                      <RichRuns
                        runs={blk.runs}
                        fallbackText={blk.text}
                        activeStyle={activeStyle}
                        highlightCitations={effectiveHighlightCitations}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ====================================================================
           LINEAR STUDIO FORMATS (Original, Editorial, Teleprompter, Screenplay, Dossier)
           ==================================================================== */
        <div>
          {visibleBlocks.map(({ blk, idx: blkIdx }) => {
            const btype = blk.type;
            const isHighlighted = highlightedBlockId === blk.id;

            if (btype === 'production_cue' && !showCues && !editMode) {
              return null;
            }

            if (editingBlockId === blk.id) {
              return (
                <div
                  key={blk.id}
                  style={{
                    margin: '14px 0',
                    padding: 16,
                    borderRadius: 12,
                    background: 'var(--bg-canvas)',
                    border: '1.5px solid var(--text-link)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 10,
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <select
                      value={draftType}
                      onChange={(e) => setDraftType(e.target.value)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 6,
                        border: '1px solid var(--border-hairline)',
                        background: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: 13,
                      }}
                    >
                      <option value="paragraph">Spoken Paragraph</option>
                      <option value="section_heading">Act / Section Heading</option>
                      <option value="sub_heading">Subheading</option>
                      <option value="blockquote">Primary Source Quote</option>
                      <option value="arabic_quote">Arabic RTL Verse</option>
                      <option value="ref_callout">REF: Citation Callout Bar</option>
                      <option value="production_cue">[B-ROLL / SFX] Cue</option>
                    </select>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="sh-btn-wine sh-btn-wine-sm"
                        onClick={() => commitBlockEdit(blkIdx)}
                      >
                        <Check size={14} /> Save &amp; Auto-Backup
                      </button>
                      <button
                        type="button"
                        className="sh-btn-outline"
                        onClick={() => setEditingBlockId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={Math.max(3, Math.ceil((draftText.length || 60) / 85))}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    dir={draftType === 'arabic_quote' ? 'rtl' : 'ltr'}
                    style={{
                      width: '100%',
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      fontFamily: 'inherit',
                      fontSize: 15,
                      lineHeight: 1.5,
                      resize: 'vertical',
                    }}
                  />
                </div>
              );
            }

            if (btype === 'divider') {
              return (
                <hr
                  key={blk.id}
                  style={{
                    border: 'none',
                    borderTop: '1px solid var(--border-hairline)',
                    margin: '26px 0',
                  }}
                />
              );
            }

            if (btype === 'image') {
              return (
                <figure key={blk.id} style={{ margin: '20px 0', textAlign: 'center' }}>
                  <img
                    src={blk.src}
                    alt={blk.alt || 'Embedded visual'}
                    style={{ maxWidth: '100%', borderRadius: 10, border: '1px solid var(--border-hairline)' }}
                  />
                </figure>
              );
            }

            if (btype === 'data_table' || btype === 'meta_table') {
              return (
                <div key={blk.id} id={blk.id}>
                  {renderDataTable(blk, activeStyle, readerPrefs.highlightCitations)}
                </div>
              );
            }

            if (btype === 'paragraph') {
              paragraphNumber += 1;
            }

            return (
              <div
                key={blk.id}
                id={blk.id}
                className={`sc-block-wrapper ${editMode ? 'edit-mode' : ''}`}
                onClick={() => editMode && startEditBlock(blk)}
                style={{
                  background: isHighlighted ? 'var(--bg-lilac-soft)' : 'transparent',
                  padding: isHighlighted ? '6px 10px' : undefined,
                  cursor: editMode ? 'pointer' : 'default',
                }}
              >
                {/* Edit Mode Floating Action Pill on Section Headings & Blocks */}
                {editMode && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: 6,
                      marginBottom: 2,
                      opacity: 0.85,
                    }}
                  >
                    {btype === 'section_heading' && blkIdx > 1 && (
                      <button
                        type="button"
                        className="sh-btn-outline"
                        style={{ height: 26, padding: '0 8px', fontSize: 11 }}
                        onClick={() => onSplitAtBlock(blk.id, blk.cleanHeading || blk.text)}
                        title="Split from this section onward into a separate Script Tab"
                      >
                        <Scissors size={11} /> Split to New Tab
                      </button>
                    )}
                    <button
                      type="button"
                      className="sh-btn-outline"
                      style={{ height: 26, padding: '0 8px', fontSize: 11 }}
                      onClick={() => startEditBlock(blk)}
                    >
                      <Edit3 size={11} /> Edit
                    </button>
                    <button
                      type="button"
                      className="sh-btn-outline"
                      style={{ height: 26, padding: '0 8px', fontSize: 11 }}
                      onClick={() => insertBlockBelow(blkIdx)}
                      title="Insert paragraph below"
                    >
                      <Plus size={11} />
                    </button>
                    <button
                      type="button"
                      className="sh-btn-outline"
                      style={{ height: 26, padding: '0 8px', fontSize: 11, color: 'var(--script-crimson)' }}
                      onClick={() => deleteBlock(blkIdx)}
                      title="Delete block"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                )}

                {btype === 'section_heading' ? (
                  <h2 className="sc-sec-heading" style={{ margin: '30px 0 14px', fontSize: '1.18em' }}>
                    {blk.cleanHeading || blk.text}
                  </h2>
                ) : btype === 'sub_heading' ? (
                  <h3
                    style={{
                      margin: '22px 0 10px',
                      fontSize: '1.05em',
                      fontWeight: 650,
                      color: 'var(--theme-accent-main)',
                      fontFamily: "'Inter', sans-serif",
                    }}
                  >
                    {blk.text}
                  </h3>
                ) : btype === 'arabic_quote' ? (
                  <div className="sc-arabic-quote">{blk.text}</div>
                ) : btype === 'blockquote' ? (
                  <blockquote className="sc-blockquote">
                    <RichRuns
                      runs={blk.runs}
                      fallbackText={blk.text}
                      activeStyle={activeStyle}
                      highlightCitations={readerPrefs.highlightCitations}
                    />
                  </blockquote>
                ) : btype === 'ref_callout' ? (
                  <div className={`sc-ref-bar ${blk.refKind || 'source'}`}>
                    <BookMarked size={14} />
                    <RichRuns
                      runs={blk.runs}
                      fallbackText={blk.text}
                      activeStyle={activeStyle}
                      highlightCitations={false}
                    />
                  </div>
                ) : btype === 'production_cue' ? (
                  <div className="sc-cue-box">
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontWeight: 700,
                        marginRight: 8,
                        fontSize: '0.9em',
                      }}
                    >
                      <Film size={13} />
                    </span>
                    <RichRuns
                      runs={blk.runs}
                      fallbackText={blk.text}
                      activeStyle={activeStyle}
                      highlightCitations={false}
                    />
                  </div>
                ) : btype === 'list_item' ? (
                  <div
                    style={{
                      display: 'flex',
                      gap: 10,
                      margin: '6px 0',
                      paddingLeft: 12,
                    }}
                  >
                    <span style={{ color: 'var(--theme-accent-main)', fontWeight: 700 }}>•</span>
                    <div style={{ flex: 1 }}>
                      <RichRuns
                        runs={blk.runs}
                        fallbackText={blk.text}
                        activeStyle={activeStyle}
                        highlightCitations={effectiveHighlightCitations}
                      />
                    </div>
                  </div>
                ) : (
                  <p style={{ margin: '0 0 16px' }}>
                    {activeStyle === 'dossier' && (
                      <span
                        className="sh-tabular"
                        style={{
                          fontFamily: "'Courier Prime', monospace",
                          fontSize: '0.78em',
                          color: 'var(--text-link)',
                          marginRight: 10,
                          userSelect: 'none',
                        }}
                      >
                        [¶{String(paragraphNumber).padStart(3, '0')}]
                      </span>
                    )}
                    <RichRuns
                      runs={blk.runs}
                      fallbackText={blk.text}
                      activeStyle={activeStyle}
                      highlightCitations={readerPrefs.highlightCitations}
                    />
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function renderDataTable(blk, activeStyle, highlightCitations) {
  const rows = blk.rows || [];
  if (rows.length === 0) return null;
  const hasHeader = blk.hasHeader !== false && rows.length > 1;
  const headRow = hasHeader ? rows[0] : null;
  const bodyRows = hasHeader ? rows.slice(1) : rows;

  return (
    <div className="sc-table-wrap">
      <table className="sc-table">
        {headRow && (
          <thead>
            <tr>
              {headRow.map((cell, cIdx) => (
                <th key={cIdx}>{cell.text}</th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {bodyRows.map((row, rIdx) => (
            <tr key={rIdx}>
              {row.map((cell, cIdx) => (
                <td key={cIdx}>
                  <RichRuns
                    runs={cell.runs}
                    fallbackText={cell.text}
                    activeStyle={activeStyle}
                    highlightCitations={highlightCitations}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
