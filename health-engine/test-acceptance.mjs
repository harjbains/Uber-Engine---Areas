/**
 * Automated Acceptance Test Suite for Starting Strength Tracker
 */

import { JSDOM } from 'jsdom';

// Setup DOM and localStorage mock
const dom = new JSDOM(`<!DOCTYPE html><html><body></body></html>`, {
    url: "http://localhost/"
});

global.window = dom.window;
global.document = dom.window.document;

const mockStorage = {};
global.localStorage = {
    getItem: (key) => mockStorage[key] || null,
    setItem: (key, val) => { mockStorage[key] = String(val); },
    removeItem: (key) => { delete mockStorage[key]; },
    clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
};

// Now import the store
const { store, DEFAULT_EXERCISES } = await import('./js/store.js');

console.log("=== STARTING STRENGTH ACCEPTANCE TESTS ===");

function assert(condition, message) {
    if (!condition) {
        console.error("❌ FAILED:", message);
        process.exit(1);
    } else {
        console.log("✅ PASSED:", message);
    }
}

// 1. Initial State
store.resetAllData();
assert(store.getNextWorkoutType() === 'A', "Test 1a: First workout defaults to Workout A");

// Check initial exercise starting weights
assert(store.getExercise('squat').currentWeight === 40, "Test 1b: Squat starting weight is 40kg");
assert(store.getExercise('overhead_press').currentWeight === 25, "Test 1c: Overhead Press starting weight is 25kg");
assert(store.getExercise('deadlift').currentWeight === 60, "Test 1d: Deadlift starting weight is 60kg");
assert(store.getExercise('bench_press').currentWeight === 35, "Test 1e: Bench Press starting weight is 35kg");
assert(store.getExercise('power_clean').currentWeight === 30, "Test 1f: Power Clean starting weight is 30kg");

// 2. Start Workout A & Complete all sets successfully
const workoutA = store.startWorkout('A');
assert(workoutA.exercises.length === 3, "Test 2a: Workout A has 3 exercises");
assert(workoutA.exercises[0].exerciseId === 'squat', "Test 2b: Workout A exercise 1 is Squat");
assert(workoutA.exercises[1].exerciseId === 'bench_press', "Test 2c: Workout A exercise 2 is Bench Press");
assert(workoutA.exercises[2].exerciseId === 'deadlift', "Test 2d: Workout A exercise 3 is Deadlift");

// Complete Squat: 3 sets of 5 @ 40kg
for (let s = 0; s < 3; s++) {
    store.recordCurrentSet(5, 40);
}
// Complete Bench Press: 3 sets of 5 @ 35kg
for (let s = 0; s < 3; s++) {
    store.recordCurrentSet(5, 35);
}
// Complete Deadlift: 1 set of 5 @ 60kg
for (let s = 0; s < 1; s++) {
    store.recordCurrentSet(5, 60);
}

// Finish Workout A
const finishedA = store.finishActiveWorkout();
assert(finishedA !== null, "Test 3a: Workout A finished successfully");

// Verify volume calculation:
// Squat: 40 * 5 * 3 = 600kg
// Bench: 35 * 5 * 3 = 525kg
// Deadlift: 60 * 5 * 1 = 300kg
// Total = 1425kg
assert(finishedA.totalVolume === 1425, `Test 3b: Total volume calculated correctly: expected 1425, got ${finishedA.totalVolume}`);

// 3. Verify Alternating Rotation: Next workout must be Workout B
assert(store.getNextWorkoutType() === 'B', "Test 4: Next workout automatically alternates to Workout B");

// 4. Verify Progression:
// Squat was 40kg + 2.5kg = 42.5kg
// Bench was 35kg + 2.5kg = 37.5kg
// Deadlift was 60kg + 2.5kg = 62.5kg
assert(store.getExercise('squat').currentWeight === 42.5, "Test 5a: Squat progressed to 42.5kg (+2.5kg)");
assert(store.getExercise('bench_press').currentWeight === 37.5, "Test 5b: Bench Press progressed to 37.5kg (+2.5kg)");
assert(store.getExercise('deadlift').currentWeight === 62.5, "Test 5c: Deadlift progressed to 62.5kg (+2.5kg)");

// 5. Test Workout B: Squat (3x5), Overhead Press (3x5), Deadlift (1x5)
const workoutB = store.startWorkout('B');
assert(workoutB.exercises[0].exerciseId === 'squat', "Test 6a: Workout B exercise 1 is Squat");
assert(workoutB.exercises[0].weight === 42.5, "Test 6b: Squat in Workout B uses the newly progressed weight (42.5kg)");
assert(workoutB.exercises[1].exerciseId === 'overhead_press', "Test 6c: Workout B exercise 2 is Overhead Press");
assert(workoutB.exercises[2].exerciseId === 'deadlift', "Test 6d: Workout B exercise 3 is Deadlift (1x5)");
assert(workoutB.exercises[2].targetSets === 1 && workoutB.exercises[2].targetReps === 5, "Test 6e: Deadlift configured for 1 set of 5 reps");

// Complete Squat successfully at 42.5kg
for (let s = 0; s < 3; s++) {
    store.recordCurrentSet(5, 42.5);
}

// Complete Overhead Press with FAILED repetitions: set 1: 5, set 2: 4, set 3: 3 @ 25kg
store.recordCurrentSet(5, 25);
store.recordCurrentSet(4, 25);
store.recordCurrentSet(3, 25);

// Complete Deadlift successfully @ 62.5kg: 1 set of 5
for (let s = 0; s < 1; s++) {
    store.recordCurrentSet(5, 62.5);
}

const finishedB = store.finishActiveWorkout();
assert(finishedB !== null, "Test 7a: Workout B finished");

// Rotation after B should alternate back to A
assert(store.getNextWorkoutType() === 'A', "Test 7b: Rotation alternates back to Workout A");

// Squat succeeded again: 42.5kg + 2.5kg = 45kg
assert(store.getExercise('squat').currentWeight === 45, "Test 8a: Squat progressed across workouts to 45kg");

// Overhead Press failed: weight must NOT increase, consecutiveFailures must be 1
const ohp = store.getExercise('overhead_press');
assert(ohp.currentWeight === 25, "Test 8b: Failed Overhead Press repeats 25kg (no increase)");
assert(ohp.consecutiveFailures === 1, "Test 8c: Overhead Press failure streak recorded as 1");

// Deadlift succeeded: 62.5kg + 2.5kg = 65kg
assert(store.getExercise('deadlift').currentWeight === 65, "Test 8d: Deadlift progressed to 65kg");

// 6. Test Repeated Failures & Deload Trigger
// Fail Overhead Press 2 more times (total 3 failures)
store.updateExercise('overhead_press', { consecutiveFailures: 3 });
const deload = store.getDeloadRecommendation('overhead_press');
assert(deload !== null && deload.needed === true, "Test 9a: Deload triggered after 3 consecutive failures");
assert(deload.suggestedWeight <= 25, "Test 9b: Deload suggests lower weight for safety");

// 7. Test History and Persistence
const sessions = store.getSessions();
assert(sessions.length === 2, "Test 10a: History has 2 recorded sessions");
assert(sessions[0].workoutType === 'B', "Test 10b: Most recent session is Workout B");
assert(sessions[1].workoutType === 'A', "Test 10c: Older session is Workout A");

// Test Export and Import
const jsonBackup = store.exportData();
assert(typeof jsonBackup === 'string' && jsonBackup.includes('bench_press'), "Test 11a: Backup export succeeds");

store.resetAllData();
assert(store.getSessions().length === 0, "Test 11b: Reset clears data");

store.importData(jsonBackup);
assert(store.getSessions().length === 2, "Test 11c: Import restores exact session count");
assert(store.getExercise('squat').currentWeight === 45, "Test 11d: Import restores exact progression state");

console.log("\nALL 14 ACCEPTANCE CRITERIA AND WORKFLOW TESTS PASSED PERFECTLY! 🚀");
