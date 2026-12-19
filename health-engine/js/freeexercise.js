/**
 * Exercise pictures from Free Exercise DB (github.com/yuhonas/free-exercise-db).
 * The name list ships with the app (data/free-exercises.json, [id, name, equipment]), so search
 * is instant and works offline. Each exercise has a start and an end photo, which the app
 * alternates so it looks like a simple animation. Images load from GitHub; personal use.
 *
 * An exercise that uses one stores mediaUrl "fx:<id>".
 */

export const FX_IMAGE_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
let indexPromise = null;

export function isFreeExerciseMedia(url) {
    return String(url || '').startsWith('fx:');
}

export function freeExerciseRef(id) {
    return `fx:${id}`;
}

export function freeExerciseFrames(ref) {
    const id = String(ref || '').replace(/^fx:/, '');
    if (!id || !/^[A-Za-z0-9_()\-,.']+$/.test(id)) return [];
    return [`${FX_IMAGE_BASE}${encodeURIComponent(id)}/0.jpg`, `${FX_IMAGE_BASE}${encodeURIComponent(id)}/1.jpg`];
}

export function loadFreeExerciseIndex() {
    if (!indexPromise) {
        indexPromise = fetch(new URL('../data/free-exercises.json', import.meta.url))
            .then(r => { if (!r.ok) throw new Error(`index ${r.status}`); return r.json(); })
            .then(rows => rows.map(([id, name, equipment]) => ({ id, name, equipment })))
            .catch(e => { indexPromise = null; throw e; });
    }
    return indexPromise;
}

// Best pictures for the app's own lifts and the PureHim plan
export const KNOWN_MATCHES = {
    bench_press: 'Barbell_Bench_Press_-_Medium_Grip',
    squat: 'Barbell_Full_Squat',
    deadlift: 'Barbell_Deadlift',
    overhead_press: 'Standing_Military_Press',
    power_clean: 'Power_Clean',
    custom_db_incline_press: 'Incline_Dumbbell_Press',
    custom_db_flyes: 'Dumbbell_Flyes',
    custom_close_grip_bench: 'Close-Grip_Barbell_Bench_Press',
    custom_overhead_db_triceps_ext: 'Standing_Dumbbell_Triceps_Extension',
    custom_db_bulgarian_split_squat: 'Split_Squat_with_Dumbbells',
    custom_db_goblet_squat: 'Goblet_Squat',
    custom_standing_db_calf_raise: 'Standing_Dumbbell_Calf_Raise',
    custom_db_reverse_lunge: 'Dumbbell_Rear_Lunge',
    custom_barbell_bent_over_row: 'Bent_Over_Barbell_Row',
    custom_one_arm_db_row: 'One-Arm_Dumbbell_Row',
    custom_db_pullover: 'Bent-Arm_Dumbbell_Pullover',
    custom_barbell_curl: 'Barbell_Curl',
    custom_db_hammer_curl: 'Hammer_Curls',
    custom_seated_db_shoulder_press: 'Seated_Dumbbell_Press',
    custom_db_lateral_raise: 'Side_Lateral_Raise',
    custom_db_rear_delt_fly: 'Seated_Bent-Over_Rear_Delt_Raise',
    custom_db_front_raise: 'Front_Dumbbell_Raise',
    custom_plank: 'Plank',
    custom_db_russian_twist: 'Russian_Twist',
    custom_db_romanian_deadlift: 'Stiff-Legged_Dumbbell_Deadlift',
    custom_db_step_up: 'Dumbbell_Step_Ups',
    custom_db_glute_bridge: 'Barbell_Glute_Bridge',
    custom_db_flat_bench_press: 'Dumbbell_Bench_Press',
    custom_db_bent_over_row: 'Bent_Over_Two-Dumbbell_Row',
    custom_db_shoulder_press: 'Dumbbell_Shoulder_Press',
    custom_db_bicep_curl: 'Dumbbell_Bicep_Curl',
    custom_db_triceps_extension: 'Dumbbell_One-Arm_Triceps_Extension',
    custom_treadmill_walk: 'Walking_Treadmill'
};

const EQUIP = { barbell: ['barbell'], dumbbells: ['dumbbell'], ez_bar: ['e-z curl bar'], other: [] };
const SYNONYMS = { db: 'dumbbell', bb: 'barbell', ohp: 'military press', rdl: 'romanian deadlift', ez: 'ez' };

function words(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/)
        .filter(Boolean)
        .map(w => SYNONYMS[w] || w.replace(/s$/, ''))
        .join(' ').split(' ').filter(w => w.length > 1);
}

/** Ranks the whole list against a name; better matches first. */
export function rankFreeExercises(index, query, equipment) {
    const want = words(query);
    if (!want.length) return [];
    const equipWords = EQUIP[equipment] || [];
    const q = String(query).toLowerCase().trim();
    return index.map(item => {
        const have = words(item.name);
        let s = 0;
        want.forEach(w => {
            if (have.includes(w)) s += 3;
            else if (have.some(h => h.startsWith(w) || w.startsWith(h))) s += 1.5;
        });
        if (s === 0) return null;
        const hits = want.filter(w => have.includes(w)).length;
        if (hits === want.length) s += 4;
        s -= Math.max(0, have.length - want.length) * 0.4;
        if (equipWords.includes(item.equipment)) s += 2;
        if (item.name.toLowerCase() === q) s += 6;
        return { item, s };
    }).filter(Boolean).sort((a, b) => b.s - a.s).map(x => x.item);
}

export async function searchFreeExercises(query, equipment) {
    const index = await loadFreeExerciseIndex();
    return rankFreeExercises(index, query, equipment);
}

/** The best picture for one of the user's exercises (a known match first). */
export async function findFreeExerciseMatch(ex, equipment) {
    const index = await loadFreeExerciseIndex();
    const known = KNOWN_MATCHES[ex.id];
    if (known) {
        const hit = index.find(i => i.id === known);
        if (hit) return hit;
    }
    return rankFreeExercises(index, ex.name, equipment)[0] || null;
}
