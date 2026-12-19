/**
 * ExerciseDB (free V1 API, no key) — exercise demo GIFs for personal use.
 * https://oss.exercisedb.dev/docs
 *
 * An exercise that uses one stores mediaUrl "edb:<exerciseId>". The GIF address is looked up
 * when shown and kept for a few days, because ExerciseDB may change its media links.
 */

export const EDB_BASE = 'https://oss.exercisedb.dev/api/v1';
const CACHE_KEY = 'ss_edb_cache_v1';
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const pending = new Map();

export function isExerciseDbMedia(url) {
    return String(url || '').startsWith('edb:');
}

export function exerciseDbRef(id) {
    return `edb:${id}`;
}

function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (e) { return {}; }
}

function writeCache(cache) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) { /* storage full: skip */ }
}

function remember(item) {
    if (!item || !item.exerciseId || !item.gifUrl) return;
    const cache = readCache();
    cache[item.exerciseId] = { gifUrl: item.gifUrl, name: item.name || '', at: Date.now() };
    writeCache(cache);
}

function toList(json) {
    if (Array.isArray(json)) return json;
    if (json && Array.isArray(json.data)) return json.data;
    return [];
}

function clean(item) {
    if (!item || typeof item !== 'object') return null;
    const id = item.exerciseId || item.id;
    const gif = item.gifUrl || (item.gifUrls && (item.gifUrls['360p'] || Object.values(item.gifUrls)[0]));
    if (!id || !gif || !/^https:\/\//i.test(String(gif))) return null;
    return {
        exerciseId: String(id),
        name: String(item.name || ''),
        gifUrl: String(gif),
        equipments: Array.isArray(item.equipments) ? item.equipments.map(String) : [],
        targetMuscles: Array.isArray(item.targetMuscles) ? item.targetMuscles.map(String) : [],
        bodyParts: Array.isArray(item.bodyParts) ? item.bodyParts.map(String) : []
    };
}

async function getJson(url) {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`ExerciseDB ${res.status}`);
    return res.json();
}

/** Search ExerciseDB by name. Resolves to [{exerciseId, name, gifUrl, equipments, ...}]. */
export async function searchExerciseDb(query) {
    const q = String(query || '').trim();
    if (!q) return [];
    const json = await getJson(`${EDB_BASE}/exercises/search?search=${encodeURIComponent(q)}`);
    const items = toList(json).map(clean).filter(Boolean);
    items.forEach(remember);
    return items;
}

const EQUIP_WORDS = {
    barbell: ['barbell'],
    dumbbells: ['dumbbell'],
    ez_bar: ['ez barbell', 'ez bar'],
    other: []
};

function words(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 1);
}

/** Orders search results so the closest name (and matching equipment) comes first. */
export function rankMatches(name, equipment, items) {
    const want = words(name);
    const equipWords = EQUIP_WORDS[equipment] || [];
    const score = (item) => {
        const n = item.name.toLowerCase();
        const have = words(n);
        let s = 0;
        want.forEach(w => { if (have.includes(w)) s += 3; else if (n.includes(w)) s += 1; });
        s -= Math.max(0, have.length - want.length) * 0.5;
        const eq = (item.equipments.join(' ') + ' ' + n).toLowerCase();
        if (equipWords.some(e => eq.includes(e))) s += 4;
        if (n === String(name).toLowerCase()) s += 5;
        return s;
    };
    return items.map(item => ({ item, s: score(item) }))
        .sort((a, b) => b.s - a.s)
        .map(x => x.item);
}

/** Finds the best guess for one of the user's exercises. */
export async function findBestMatch(name, equipment) {
    const equipWord = (EQUIP_WORDS[equipment] || [])[0];
    const lower = String(name).toLowerCase();
    let items = await searchExerciseDb(equipWord && !lower.includes(equipWord.split(' ')[0]) ? `${equipWord} ${name}` : name);
    if (!items.length) items = await searchExerciseDb(name);
    return rankMatches(name, equipment, items)[0] || null;
}

/** Turns "edb:<id>" into a GIF address, using the saved copy when it is fresh. */
export async function resolveExerciseDbGif(ref) {
    const id = String(ref || '').slice(4);
    if (!id) return '';
    const cache = readCache();
    const hit = cache[id];
    if (hit && Date.now() - hit.at < MAX_AGE_MS) return hit.gifUrl;
    if (!pending.has(id)) {
        pending.set(id, getJson(`${EDB_BASE}/exercises/${encodeURIComponent(id)}`)
            .then(json => {
                const raw = json && json.data && !Array.isArray(json.data) ? json.data : (toList(json)[0] || json);
                const item = clean(raw);
                if (item) remember(item);
                return item ? item.gifUrl : '';
            })
            .catch(() => '')
            .finally(() => pending.delete(id)));
    }
    const fresh = await pending.get(id);
    return fresh || (hit ? hit.gifUrl : '');
}
