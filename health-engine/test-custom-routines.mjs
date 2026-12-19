/**
 * Tests for custom routines, custom exercises and text size (v4.0)
 * Run: node test-custom-routines.mjs
 */
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!DOCTYPE html><html><body></body></html>`, { url: 'http://localhost/' });
global.window = dom.window;
global.document = dom.window.document;
const mem = {};
global.localStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
    clear: () => { Object.keys(mem).forEach(k => delete mem[k]); }
};

const { store } = await import('./js/store.js');

let failed = 0;
function assert(cond, msg) {
    if (cond) console.log('✅', msg);
    else { console.error('❌', msg); failed++; }
}

store.resetAllData(false);

// Defaults: A and B routines, A first
assert(store.getRoutines().map(r => r.id).join(',') === 'A,B', 'Default routines are Workout A and B');
assert(store.getNextWorkoutType() === 'A', 'First workout is A');

// Custom exercise
const goblet = store.createExercise({
    name: 'Goblet Squat', defaultSets: 3, defaultReps: 12, currentWeight: 16, increment: 2,
    notes: 'Elbows inside knees', mediaUrl: 'https://example.com/goblet.gif', mediaType: 'image'
});
assert(goblet.id.startsWith('custom_') && goblet.custom, 'Custom exercise gets a custom_ id');
assert(store.getLibraryExercises().some(e => e.id === goblet.id), 'Custom exercise is in the library');

const plank = store.createExercise({ name: 'Push Up', defaultSets: 3, defaultReps: 15, currentWeight: 0, increment: 0 });
assert(plank.increment === 0, 'Increment of 0 is kept (not replaced by 2.5)');

// Custom routine
const legs = store.saveRoutine({
    name: 'Legs Day',
    exercises: [{ exerciseId: goblet.id, sets: 4, reps: 10 }, { exerciseId: plank.id, sets: 2, reps: 20 }]
});
assert(store.getRoutines().length === 3, 'Routine added');

// Rotation A -> B -> Legs -> A
function runWorkout(type, success = true) {
    store.startWorkout(type);
    const w = store.getActiveWorkout();
    w.exercises.forEach(ex => ex.sets.forEach(s => { s.completed = true; s.actualReps = success ? s.targetReps : 0; }));
    store.saveActiveWorkout();
    // make sure each session gets a distinct, increasing date
    const s = store.finishActiveWorkout();
    return s;
}
const sA = runWorkout('A');
sA.date = new Date(Date.now() - 3000).toISOString();
const sB = runWorkout('B');
sB.date = new Date(Date.now() - 2000).toISOString();
assert(store.getNextWorkoutType() === legs.id, 'After B comes the custom routine');

store.startWorkout(legs.id);
const active = store.getActiveWorkout();
assert(active.workoutName === 'Legs Day', 'Active workout carries the routine name');
assert(active.exercises[0].sets.length === 4 && active.exercises[0].targetReps === 10, 'Per-routine sets and reps are used');
assert(active.exercises[0].weight === 16, 'Custom exercise starts at its set weight');
active.exercises.forEach(ex => ex.sets.forEach(s => { s.completed = true; s.actualReps = s.targetReps; }));
store.saveActiveWorkout();
const sL = store.finishActiveWorkout();
assert(sL.workoutType === legs.id, 'Session stores the routine id');
assert(store.getNextWorkoutType() === 'A', 'Rotation wraps back to Workout A');
assert(store.getRoutineName(sL.workoutType) === 'Legs Day', 'History can resolve the routine name');

const gobletSug = store.getSuggestedWeight(goblet.id);
assert(gobletSug.suggestedWeight === 18, 'Custom exercise progresses by its own increment (16 -> 18)');
const pushSug = store.getSuggestedWeight(plank.id);
assert(pushSug.suggestedWeight === 0 && pushSug.delta === 0, 'Bodyweight exercise with 0 increment stays at 0');

// Deload floor for custom exercises is 0, not the 20 kg bar
store.updateExercise(goblet.id, { consecutiveFailures: 3, currentWeight: 10 });
const deload = store.getDeloadRecommendation(goblet.id);
assert(deload && deload.suggestedWeight < 20, 'Custom exercise deload is not forced up to 20 kg');
store.updateExercise(goblet.id, { consecutiveFailures: 0, currentWeight: 18 });

// Edit details incl. media
store.saveExerciseDetails('squat', { mediaUrl: 'https://example.com/squat.mp4', mediaType: 'video', notes: 'Knees out' });
assert(store.getExercise('squat').mediaUrl.endsWith('squat.mp4'), 'Built-in exercise can get a demo video');

// Config snapshot round trip (what syncs between devices)
const snap = JSON.parse(JSON.stringify(store.getConfigSnapshot()));
assert(snap.exerciseMeta.squat.notes === 'Knees out' && snap.routines.length === 3, 'Config snapshot holds routines and exercise extras');

// Archive exercise removes it from routines but keeps history
store.archiveExercise(plank.id);
assert(!store.getLibraryExercises().some(e => e.id === plank.id), 'Removed exercise leaves the library');
assert(!store.getRoutine(legs.id).exercises.some(i => i.exerciseId === plank.id), 'Removed exercise leaves routines');
assert(store.getSessions().some(s => s.exercises.some(e => e.exerciseId === plank.id)), 'History still has the removed exercise');

// Delete routine keeps name for history
store.deleteRoutine(legs.id);
assert(store.getRoutines().length === 2, 'Deleted routine hidden from routines');
assert(store.getRoutineName(legs.id) === 'Legs Day', 'Deleted routine name still shows in history');

// Reorder
store.moveRoutine('B', -1);
assert(store.getRoutines()[0].id === 'B', 'Routines can be reordered');

// Text size
assert(store.setTextScale(1.35) === 1.35, 'Text size set to 135%');
assert(store.setTextScale(5) === 2, 'Text size clamps at 200%');
assert(store.setTextScale(0.2) === 0.9, 'Text size clamps at 90%');

// Backup round trip keeps routines
const backup = store.exportData();
store.resetAllData(false);
assert(store.getRoutines().length === 2 && store.getRoutines()[0].id === 'A', 'Reset restores default routines');
store.importData(backup);
assert(store.getRoutines()[0].id === 'B' && store.getRoutine(legs.id), 'Backup restore brings routines back');

if (failed) {
    console.error(`\n${failed} test(s) failed`);
    process.exit(1);
}
console.log('\nAll custom routine tests passed');
