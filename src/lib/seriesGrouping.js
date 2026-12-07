/**
 * Series grouping helper for ScriptHouse.
 * Organizes scripts under collapsible Series parent tabs (e.g.
 * "Women Who Shaped Islamic History" -> Fatima al-Fihri, Razia Sultana, ...)
 * while preserving original episode numbering and fallback behavior for
 * custom/uploaded scripts.
 */

const CITY_YEAR_RE = /^[A-Za-z\s–\-&]+,\s*\d{4}(?:\s*[–\-]\s*\d{4})?$/;

export function getScriptSeries(script) {
  if (!script) return 'General Scripts';

  const explicit = (script.series || '').trim();
  if (explicit) return explicit;

  for (const row of script.metaRows || []) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const key = String(row[0] || '').toLowerCase();
    const val = String(row[1] || '').trim();
    if (!val) continue;
    if (key.includes('series')) {
      return val;
    }
    if (key.includes('episode') || key.includes('category')) {
      const parts = val.split(/\s*[—\-]\s*/);
      const candidate = parts.length > 1 ? parts.slice(1).join(' - ').trim() : val;
      if (candidate && !CITY_YEAR_RE.test(candidate)) {
        return candidate;
      }
    }
  }

  const cat = (script.metrics?.category || '').trim();
  if (cat && !CITY_YEAR_RE.test(cat)) {
    return cat;
  }

  return 'General Scripts';
}

export function groupScriptsBySeries(scripts = []) {
  const groups = [];
  const byKey = new Map();

  for (const sc of scripts) {
    const name = getScriptSeries(sc);
    const key = name.toLowerCase();
    let grp = byKey.get(key);
    if (!grp) {
      grp = {
        key,
        name,
        scripts: [],
        totalWords: 0,
        totalRuntime175Min: 0,
      };
      byKey.set(key, grp);
      groups.push(grp);
    }
    grp.scripts.push(sc);
    grp.totalWords += sc.metrics?.spokenWords || 0;
    grp.totalRuntime175Min =
      Math.round((grp.totalRuntime175Min + (sc.metrics?.runtime175Min || 0)) * 10) / 10;
  }

  return groups;
}
