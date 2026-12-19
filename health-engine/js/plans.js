/**
 * Ready-made training plans added to the app once (by fixed ids, so nothing is duplicated
 * across devices). Rep ranges: the target reps are the top of the range; the note says the range.
 */

const COMPOUND_REST = 'Rest 2–3 min.';
const REST = 'Rest 90–120 s.';
const range = (r, extra = '') => `${r} reps, 1–3 in reserve. Add weight once every set reaches the top.${extra ? ' ' + extra : ''}`;

// id -> exercise details. bench_press, squat and deadlift are the app's built-in lifts.
export const PUREHIM_EXERCISES = {
    custom_db_incline_press: { name: 'Dumbbell Incline Press', equipment: 'dumbbells', increment: 2, notes: range('8–12', REST) },
    custom_db_flyes: { name: 'Dumbbell Flyes', equipment: 'dumbbells', increment: 1, notes: range('10–12', REST) },
    custom_close_grip_bench: { name: 'Close-Grip Bench Press', equipment: 'barbell', increment: 2.5, notes: range('8–12', REST) },
    custom_overhead_db_triceps_ext: { name: 'Overhead DB Triceps Extension', equipment: 'dumbbells', increment: 1, notes: range('10–12', REST) },
    custom_db_bulgarian_split_squat: { name: 'DB Bulgarian Split Squat', equipment: 'dumbbells', increment: 2, notes: range('8–10', 'Reps are each leg. ' + REST) },
    custom_db_goblet_squat: { name: 'Dumbbell Goblet Squat', equipment: 'dumbbells', increment: 2, notes: range('10–12', REST) },
    custom_standing_db_calf_raise: { name: 'Standing DB Calf Raise', equipment: 'dumbbells', increment: 2, notes: range('12–15', REST) },
    custom_db_reverse_lunge: { name: 'Dumbbell Reverse Lunge', equipment: 'dumbbells', increment: 2, notes: range('10', 'Reps are each leg. ' + REST) },
    custom_barbell_bent_over_row: { name: 'Barbell Bent-Over Row', equipment: 'barbell', increment: 2.5, notes: range('8–12', REST) },
    custom_one_arm_db_row: { name: 'One-Arm Dumbbell Row', equipment: 'dumbbells', increment: 2, notes: range('10–12', 'Reps are each arm. ' + REST) },
    custom_db_pullover: { name: 'Dumbbell Pullover', equipment: 'dumbbells', increment: 2, notes: range('10–12', REST) },
    custom_barbell_curl: { name: 'Barbell Bicep Curl', equipment: 'barbell', increment: 2.5, notes: range('8–12', REST) },
    custom_db_hammer_curl: { name: 'Dumbbell Hammer Curl', equipment: 'dumbbells', increment: 1, notes: range('10–12', REST) },
    custom_seated_db_shoulder_press: { name: 'Seated DB Shoulder Press', equipment: 'dumbbells', increment: 2, notes: range('8–12', REST) },
    custom_db_lateral_raise: { name: 'Dumbbell Lateral Raise', equipment: 'dumbbells', increment: 1, notes: range('10–15', REST) },
    custom_db_rear_delt_fly: { name: 'Dumbbell Rear Delt Fly', equipment: 'dumbbells', increment: 1, notes: range('10–15', REST) },
    custom_db_front_raise: { name: 'Dumbbell Front Raise', equipment: 'dumbbells', increment: 1, notes: range('10–12', REST) },
    custom_plank: { name: 'Plank', equipment: 'other', increment: 0, notes: 'Hold 30–60 seconds. Log the seconds as reps.' },
    custom_db_russian_twist: { name: 'Dumbbell Russian Twist', equipment: 'dumbbells', increment: 1, notes: range('12', 'Reps are each side.') },
    custom_db_romanian_deadlift: { name: 'Dumbbell Romanian Deadlift', equipment: 'dumbbells', increment: 2, notes: range('8–12', REST) },
    custom_db_step_up: { name: 'Dumbbell Step-Up', equipment: 'dumbbells', increment: 2, notes: range('10', 'Reps are each leg. ' + REST) },
    custom_db_glute_bridge: { name: 'Dumbbell Glute Bridge', equipment: 'dumbbells', increment: 2, notes: range('10–12', REST) },
    custom_db_flat_bench_press: { name: 'Dumbbell Flat Bench Press', equipment: 'dumbbells', increment: 2, notes: range('8–12', REST) },
    custom_db_bent_over_row: { name: 'Dumbbell Bent-Over Row', equipment: 'dumbbells', increment: 2, notes: range('10–12', REST) },
    custom_db_shoulder_press: { name: 'Dumbbell Shoulder Press', equipment: 'dumbbells', increment: 2, notes: range('10–12', REST) },
    custom_db_bicep_curl: { name: 'Dumbbell Bicep Curl', equipment: 'dumbbells', increment: 1, notes: range('10–12', REST) },
    custom_db_triceps_extension: { name: 'Dumbbell Triceps Extension', equipment: 'dumbbells', increment: 1, notes: range('10–12', REST) },
    custom_treadmill_walk: {
        name: 'Treadmill Walk', equipment: 'other', increment: 0,
        notes: 'Log minutes as reps. Start at 10, build to 20–30 at a comfortable pace, incline if comfortable. Then 2–3 stretches for today\'s muscles, 20–30 s each (hamstrings, quads, chest, shoulders, hip flexors, calves).'
    }
};

// Notes for the app's built-in lifts when used in this plan (only set if the lift has no notes yet)
export const PUREHIM_BUILTIN_NOTES = {
    bench_press: range('8–12', COMPOUND_REST + ' Warm up with lighter sets first.'),
    squat: range('8–10', COMPOUND_REST + ' Warm up with lighter sets first.'),
    deadlift: range('5–8', COMPOUND_REST + ' Warm up with lighter sets first.')
};

const T = ['custom_treadmill_walk', 1, 10];

export const PUREHIM_ROUTINES = [
    { id: 'r_purehim_mon', name: 'Mon · Chest & Triceps', exercises: [
        ['bench_press', 3, 12], ['custom_db_incline_press', 3, 12], ['custom_db_flyes', 2, 12],
        ['custom_close_grip_bench', 3, 12], ['custom_overhead_db_triceps_ext', 2, 12], T] },
    { id: 'r_purehim_tue', name: 'Tue · Legs & Calves', exercises: [
        ['squat', 3, 10], ['custom_db_bulgarian_split_squat', 3, 10], ['custom_db_goblet_squat', 2, 12],
        ['custom_standing_db_calf_raise', 3, 15], ['custom_db_reverse_lunge', 2, 10], T] },
    { id: 'r_purehim_wed', name: 'Wed · Back & Biceps', exercises: [
        ['custom_barbell_bent_over_row', 3, 12], ['custom_one_arm_db_row', 3, 12], ['custom_db_pullover', 2, 12],
        ['custom_barbell_curl', 3, 12], ['custom_db_hammer_curl', 2, 12], T] },
    { id: 'r_purehim_thu', name: 'Thu · Shoulders & Core', exercises: [
        ['custom_seated_db_shoulder_press', 3, 12], ['custom_db_lateral_raise', 3, 15], ['custom_db_rear_delt_fly', 3, 15],
        ['custom_db_front_raise', 2, 12], ['custom_plank', 3, 60], ['custom_db_russian_twist', 2, 12], T] },
    { id: 'r_purehim_fri', name: 'Fri · Posterior Chain', exercises: [
        ['deadlift', 3, 8], ['custom_db_romanian_deadlift', 3, 12], ['custom_db_step_up', 2, 10],
        ['custom_db_glute_bridge', 3, 12], ['custom_standing_db_calf_raise', 3, 15], T] },
    { id: 'r_purehim_sat', name: 'Sat · Upper Body & Arms', exercises: [
        ['custom_db_flat_bench_press', 3, 12], ['custom_db_bent_over_row', 3, 12], ['custom_db_shoulder_press', 2, 12],
        ['custom_db_bicep_curl', 3, 12], ['custom_db_hammer_curl', 2, 12], ['custom_db_triceps_extension', 3, 12],
        ['custom_db_lateral_raise', 2, 15], T] }
];

export const PUREHIM_PLAN_KEY = 'purehim_v1';
