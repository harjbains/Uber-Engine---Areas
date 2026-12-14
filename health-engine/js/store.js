/**
 * Starting Strength Tracker - Data Store & Progression Engine
 * Local-first storage with automatic Supabase database sync (same project as Uber Engine)
 */

import { db } from './db.js';

const STORAGE_KEYS = {
    APP_STATE: 'ss_app_state_v1',
    SESSIONS: 'ss_sessions_v1',
    EXERCISES: 'ss_exercises_v1',
    SETTINGS: 'ss_settings_v1',
    ACTIVE_WORKOUT: 'ss_active_workout_v1',
    BODY_ENTRIES: 'ss_body_entries_v1'
};

export const DEFAULT_EXERCISES = {
    squat: {
        id: 'squat',
        name: 'Squat',
        startingWeight: 40,
        currentWeight: 40,
        increment: 2.5,
        defaultSets: 3,
        defaultReps: 5,
        consecutiveFailures: 0
    },
    overhead_press: {
        id: 'overhead_press',
        name: 'Overhead Press',
        startingWeight: 25,
        currentWeight: 25,
        increment: 1.0,
        defaultSets: 3,
        defaultReps: 5,
        consecutiveFailures: 0
    },
    deadlift: {
        id: 'deadlift',
        name: 'Deadlift',
        startingWeight: 60,
        currentWeight: 60,
        increment: 2.5,
        defaultSets: 1,
        defaultReps: 5,
        consecutiveFailures: 0
    },
    bench_press: {
        id: 'bench_press',
        name: 'Bench Press',
        startingWeight: 35,
        currentWeight: 35,
        increment: 2.5,
        defaultSets: 3,
        defaultReps: 5,
        consecutiveFailures: 0
    },
    power_clean: {
        id: 'power_clean',
        name: 'Power Clean',
        startingWeight: 30,
        currentWeight: 30,
        increment: 2.5,
        defaultSets: 5,
        defaultReps: 3,
        consecutiveFailures: 0
    }
};

export const DEFAULT_SETTINGS = {
    extraLargeText: false,
    restTimerSeconds: 180,
    deloadPercentage: 10,
    maxFailuresBeforeDeload: 3,
    soundEnabled: true,
    vibrateEnabled: true,
    units: 'kg',
    bodyWeightUnit: 'kg',    // 'kg' | 'lbs' | 'st_lb'
    bodyMeasureUnit: 'cm'    // 'cm' | 'in'
};

export const WORKOUT_TEMPLATES = {
    A: {
        id: 'A',
        name: 'Workout A',
        exercises: ['squat', 'bench_press', 'deadlift']
    },
    B: {
        id: 'B',
        name: 'Workout B',
        exercises: ['squat', 'overhead_press', 'deadlift']
    }
};

class Store {
    constructor() {
        this.syncStatus = 'idle'; // idle | syncing | synced | offline | setup_needed | error
        this.syncMessage = 'Connecting...';
        this.lastSyncedAt = null;
        this._syncListeners = new Set();
        this.init();
    }

    onSyncChange(listener) {
        this._syncListeners.add(listener);
        return () => this._syncListeners.delete(listener);
    }

    setSyncStatus(status, message, dataChanged = false) {
        this.syncStatus = status;
        this.syncMessage = message;
        if (status === 'synced') {
            this.lastSyncedAt = new Date().toISOString();
        }
        this._syncListeners.forEach(fn => {
            try {
                fn({ status, message, lastSyncedAt: this.lastSyncedAt, dataChanged });
            } catch (e) {
                console.warn('Sync listener error:', e);
            }
        });
    }

    getSyncInfo() {
        return {
            status: this.syncStatus,
            message: this.syncMessage,
            lastSyncedAt: this.lastSyncedAt
        };
    }

    _isBrowserRuntime() {
        return typeof window !== 'undefined' && !(typeof process !== 'undefined' && process.versions && process.versions.node);
    }

    async _runCloudOp(opFn) {
        if (!this._isBrowserRuntime()) return;
        try {
            const res = await opFn();
            if (!res) return;
            if (res.status === 'ok') {
                this.setSyncStatus('synced', 'Saved to Supabase');
            } else if (res.status === 'setup_needed') {
                this.setSyncStatus('setup_needed', 'Run starting_strength_supabase.sql in Supabase');
            } else if (res.status === 'offline') {
                this.setSyncStatus('offline', 'Offline (saved locally)');
            } else if (res.status === 'error') {
                this.setSyncStatus('error', res.error || 'Sync failed (saved locally)');
            }
        } catch (err) {
            console.warn('Background cloud sync error:', err);
            this.setSyncStatus('offline', 'Offline (saved locally)');
        }
    }

    async syncFromCloud() {
        if (!this._isBrowserRuntime()) return { status: 'offline' };
        this.setSyncStatus('syncing', 'Syncing with Supabase...');

        try {
            const res = await db.fetchAllData();
            if (res.status !== 'ok') {
                if (res.status === 'setup_needed') {
                    this.setSyncStatus('setup_needed', 'Run starting_strength_supabase.sql in Supabase');
                } else if (res.status === 'offline') {
                    this.setSyncStatus('offline', 'Offline (using local data)');
                } else {
                    this.setSyncStatus('error', res.error || 'Database error');
                }
                return res;
            }

            let dataChanged = false;

            // 1. Merge sessions by id (cloud + any unsynced local sessions)
            const cloudSessions = res.sessions || [];
            const cloudMap = new Map(cloudSessions.map(s => [s.id, s]));
            const localOnlySessions = this.sessions.filter(s => !cloudMap.has(s.id));

            // Push any local sessions not yet in Supabase
            for (const localSess of localOnlySessions) {
                await db.upsertSession(localSess);
            }

            // Combined session list
            const mergedMap = new Map();
            cloudSessions.forEach(s => mergedMap.set(s.id, s));
            localOnlySessions.forEach(s => mergedMap.set(s.id, s));
            const mergedSessions = Array.from(mergedMap.values()).sort(
                (a, b) => new Date(b.date) - new Date(a.date)
            );

            if (JSON.stringify(mergedSessions) !== JSON.stringify(this.sessions)) {
                this.sessions = mergedSessions;
                this.saveSessions();
                dataChanged = true;
            }

            // 2. Sync exercises
            const cloudExercises = res.exercises || {};
            const cloudExKeys = Object.keys(cloudExercises);
            if (cloudExKeys.length === 0) {
                // First time setup: seed Supabase with local exercises
                await db.upsertExercises(this.exercises);
            } else if (localOnlySessions.length > 0) {
                // Local has newer offline workouts; push updated local weights up
                await db.upsertExercises(this.exercises);
            } else {
                // Pull cloud exercises (preserving any defaults for missing keys)
                const mergedEx = { ...JSON.parse(JSON.stringify(DEFAULT_EXERCISES)), ...this.exercises };
                cloudExKeys.forEach(id => {
                    mergedEx[id] = { ...mergedEx[id], ...cloudExercises[id] };
                });
                if (JSON.stringify(mergedEx) !== JSON.stringify(this.exercises)) {
                    this.exercises = mergedEx;
                    this.saveExercises();
                    dataChanged = true;
                }
            }

            // 3. Sync settings
            if (!res.settings) {
                await db.upsertSettings(this.settings);
            } else {
                const mergedSettings = {
                    ...DEFAULT_SETTINGS,
                    ...res.settings,
                    // Preserve local body unit preferences (not stored in legacy ss_settings columns)
                    bodyWeightUnit: this.settings.bodyWeightUnit || DEFAULT_SETTINGS.bodyWeightUnit,
                    bodyMeasureUnit: this.settings.bodyMeasureUnit || DEFAULT_SETTINGS.bodyMeasureUnit
                };
                if (JSON.stringify(mergedSettings) !== JSON.stringify(this.settings)) {
                    this.settings = mergedSettings;
                    this.saveSettings();
                    dataChanged = true;
                }
            }

            // 4. Sync body measurements (if ss_body_measurements table is available)
            if (Array.isArray(res.bodyEntries)) {
                const cloudBodyMap = new Map(res.bodyEntries.map(e => [e.id, e]));
                const localOnlyBody = this.bodyEntries.filter(e => !cloudBodyMap.has(e.id));
                for (const localEntry of localOnlyBody) {
                    await db.upsertBodyEntry(localEntry);
                }

                const mergedBodyMap = new Map();
                res.bodyEntries.forEach(e => mergedBodyMap.set(e.id, e));
                this.bodyEntries.forEach(localEntry => {
                    const cloudEntry = mergedBodyMap.get(localEntry.id);
                    if (!cloudEntry || new Date(localEntry.updatedAt || 0) > new Date(cloudEntry.updatedAt || 0)) {
                        mergedBodyMap.set(localEntry.id, localEntry);
                    }
                });
                const mergedBody = Array.from(mergedBodyMap.values()).sort((a, b) =>
                    String(b.date).localeCompare(String(a.date))
                );
                if (JSON.stringify(mergedBody) !== JSON.stringify(this.bodyEntries)) {
                    this.bodyEntries = mergedBody;
                    this.saveBodyEntries();
                    dataChanged = true;
                }
            }

            this.setSyncStatus('synced', 'Synced with Supabase', dataChanged);
            return { status: 'ok', dataChanged };
        } catch (err) {
            console.warn('Cloud sync failed:', err);
            this.setSyncStatus('offline', 'Offline (using local data)');
            return { status: 'offline' };
        }
    }

    init() {
        // Load or initialize exercises
        const storedExercises = localStorage.getItem(STORAGE_KEYS.EXERCISES);
        if (storedExercises) {
            try {
                this.exercises = JSON.parse(storedExercises);
            } catch (e) {
                console.error("Error parsing exercises, resetting to defaults", e);
                this.exercises = JSON.parse(JSON.stringify(DEFAULT_EXERCISES));
                this.saveExercises();
            }
        } else {
            this.exercises = JSON.parse(JSON.stringify(DEFAULT_EXERCISES));
            this.saveExercises();
        }

        // Load or initialize settings
        const storedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        if (storedSettings) {
            try {
                this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(storedSettings) };
                // Default to compact mode as requested by user
                this.settings.extraLargeText = false;
            } catch (e) {
                this.settings = { ...DEFAULT_SETTINGS };
                this.saveSettings();
            }
        } else {
            this.settings = { ...DEFAULT_SETTINGS };
            this.saveSettings();
        }

        // Load sessions history
        const storedSessions = localStorage.getItem(STORAGE_KEYS.SESSIONS);
        if (storedSessions) {
            try {
                this.sessions = JSON.parse(storedSessions);
            } catch (e) {
                console.error("Error parsing sessions, initializing empty", e);
                this.sessions = [];
                this.saveSessions();
            }
        } else {
            this.sessions = [];
            this.saveSessions();
        }

        // Load active in-progress workout if any
        const storedActive = localStorage.getItem(STORAGE_KEYS.ACTIVE_WORKOUT);
        if (storedActive) {
            try {
                this.activeWorkout = JSON.parse(storedActive);
            } catch (e) {
                this.activeWorkout = null;
                localStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT);
            }
        } else {
            this.activeWorkout = null;
        }

        // Load body measurements history
        const storedBody = localStorage.getItem(STORAGE_KEYS.BODY_ENTRIES);
        if (storedBody) {
            try {
                this.bodyEntries = JSON.parse(storedBody);
                if (!Array.isArray(this.bodyEntries)) this.bodyEntries = [];
            } catch (e) {
                this.bodyEntries = [];
                this.saveBodyEntries();
            }
        } else {
            this.bodyEntries = [];
            this.saveBodyEntries();
        }
    }

    saveBodyEntries() {
        localStorage.setItem(STORAGE_KEYS.BODY_ENTRIES, JSON.stringify(this.bodyEntries));
    }

    saveExercises() {
        localStorage.setItem(STORAGE_KEYS.EXERCISES, JSON.stringify(this.exercises));
    }

    saveSettings() {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(this.settings));
    }

    saveSessions() {
        localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(this.sessions));
    }

    saveActiveWorkout() {
        if (this.activeWorkout) {
            localStorage.setItem(STORAGE_KEYS.ACTIVE_WORKOUT, JSON.stringify(this.activeWorkout));
        } else {
            localStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT);
        }
    }

    getExercises() {
        return this.exercises;
    }

    getExercise(id) {
        return this.exercises[id] || null;
    }

    updateExercise(id, updates) {
        if (this.exercises[id]) {
            this.exercises[id] = { ...this.exercises[id], ...updates };
            this.saveExercises();
            this._runCloudOp(() => db.upsertExercise(this.exercises[id]));
        }
    }

    getSettings() {
        return this.settings;
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };
        this.saveSettings();
        this._runCloudOp(() => db.upsertSettings(this.settings));
    }

    getSessions() {
        // Return sorted newest first
        return [...this.sessions].sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    getSessionById(id) {
        return this.sessions.find(s => s.id === id) || null;
    }

    saveSessionRecord(session) {
        const existingIdx = this.sessions.findIndex(s => s.id === session.id);
        if (existingIdx >= 0) {
            this.sessions[existingIdx] = session;
        } else {
            this.sessions.unshift(session);
        }
        this.saveSessions();
        this._runCloudOp(() => db.upsertSession(session));
    }

    deleteSessionRecord(id) {
        this.sessions = this.sessions.filter(s => s.id !== id);
        this.saveSessions();
        this._runCloudOp(() => db.deleteSession(id));
    }

    // Determine the next scheduled workout (A or B)
    getNextWorkoutType() {
        if (this.sessions.length === 0) {
            return 'A'; // Start with Workout A
        }
        // Look at the latest session
        const sorted = this.getSessions();
        const lastSession = sorted[0];
        return lastSession.workoutType === 'A' ? 'B' : 'A';
    }

    getLastSession() {
        const sorted = this.getSessions();
        return sorted.length > 0 ? sorted[0] : null;
    }

    // Get previous performance of an exercise
    getLastExercisePerformance(exerciseId) {
        const sorted = this.getSessions();
        for (const session of sorted) {
            const exData = session.exercises.find(e => e.exerciseId === exerciseId);
            if (exData && exData.sets && exData.sets.length > 0) {
                return {
                    date: session.date,
                    workoutType: session.workoutType,
                    weight: exData.weight,
                    sets: exData.sets,
                    completedSuccessfully: exData.completedSuccessfully
                };
            }
        }
        return null;
    }

    // Check if an exercise needs a deload recommendation
    getDeloadRecommendation(exerciseId) {
        const ex = this.exercises[exerciseId];
        if (!ex) return null;
        if (ex.consecutiveFailures >= (this.settings.maxFailuresBeforeDeload || 3)) {
            const deloadPct = (this.settings.deloadPercentage || 10) / 100;
            const reduced = ex.currentWeight * (1 - deloadPct);
            // Round to nearest 2.5 or 1 kg depending on increment
            const step = ex.increment <= 1.0 ? 1.0 : 2.5;
            const suggestedDeloadWeight = Math.max(20, Math.round(reduced / step) * step);
            return {
                needed: true,
                currentWeight: ex.currentWeight,
                suggestedWeight: suggestedDeloadWeight,
                failures: ex.consecutiveFailures
            };
        }
        return null;
    }

    // Mark Rippetoe's Starting Strength Novice Linear Progression suggested weight
    getSuggestedWeight(exerciseId) {
        const ex = this.exercises[exerciseId] || DEFAULT_EXERCISES[exerciseId];
        if (!ex) return null;

        const inc = Number(ex.increment) || 2.5;
        const step = inc <= 1.0 ? 1.0 : 2.5;
        const lastPerf = this.getLastExercisePerformance(exerciseId);
        const deloadInfo = this.getDeloadRecommendation(exerciseId);

        // Count completed sessions for this lift
        let sessionCount = 0;
        for (const s of this.sessions) {
            if (s.exercises && s.exercises.some(e => e.exerciseId === exerciseId)) {
                sessionCount++;
            }
        }

        // Exercise-specific Rippetoe Starting Strength guidance
        const rippetoeGuides = {
            squat: `SS Novice LP (3×5): Add ${inc} kg each workout (Workout A or B); rest 3–5 min between heavy sets`,
            bench_press: `SS Upper LP (3×5): Add ${inc} kg per session`,
            overhead_press: `SS Press LP (3×5): Add ${inc} kg per session; rest 3–5 min for full recovery`,
            deadlift: `SS Deadlift LP (1×5): Single heavy work set; add ${inc} kg each session (Workout A or B)`,
            power_clean: `SS Power Clean (5×3): Fast explosive reps; add ${inc} kg per session`
        };
        const rippetoeTip = rippetoeGuides[exerciseId] || `SS Linear Progression: +${inc} kg when all reps completed`;

        // Rule 1: 3 consecutive failures → 10% Starting Strength reset/deload
        if (deloadInfo && deloadInfo.needed) {
            const delta = Number((deloadInfo.suggestedWeight - ex.currentWeight).toFixed(2));
            return {
                exerciseId,
                suggestedWeight: deloadInfo.suggestedWeight,
                lastWeight: lastPerf ? Number(lastPerf.weight) : ex.currentWeight,
                delta,
                status: 'deload',
                badgeText: `SS RESET (-10%)`,
                reason: `${deloadInfo.failures} failed sessions — Rippetoe 10% deload to ${deloadInfo.suggestedWeight} kg`,
                rippetoeTip
            };
        }

        // Rule 2: First session (no recorded history yet)
        if (!lastPerf) {
            return {
                exerciseId,
                suggestedWeight: Number(ex.currentWeight),
                lastWeight: null,
                delta: 0,
                status: 'first',
                badgeText: 'SS STARTING WEIGHT',
                reason: 'Day 1 baseline — warm up from empty bar (20 kg) & add weight until bar speed slows slightly',
                rippetoeTip
            };
        }

        const lastWeight = Number(lastPerf.weight);
        const daysSinceLast = Math.floor((Date.now() - new Date(lastPerf.date).getTime()) / (1000 * 60 * 60 * 24));

        // Rule 3: Last session PASSED (all prescribed reps met)
        if (lastPerf.completedSuccessfully) {
            // Layoff check (≥ 14 days away): Rippetoe recommends ~10% lighter return
            if (daysSinceLast >= 14) {
                const layoffWeight = Math.max(20, Math.round((lastWeight * 0.9) / step) * step);
                return {
                    exerciseId,
                    suggestedWeight: layoffWeight,
                    lastWeight,
                    delta: Number((layoffWeight - lastWeight).toFixed(2)),
                    status: 'layoff',
                    badgeText: `SS RETURN (-10%)`,
                    reason: `${daysSinceLast} days since last session — Starting Strength 10% light return`,
                    rippetoeTip
                };
            }

            const nextWeight = Number((lastWeight + inc).toFixed(2));
            return {
                exerciseId,
                suggestedWeight: nextWeight,
                lastWeight,
                delta: inc,
                status: 'progress',
                badgeText: `+${inc} KG PROGRESSION`,
                reason: `Passed ${lastWeight} kg last session (Workout ${lastPerf.workoutType || '?'}) → add ${inc} kg (Starting Strength LP)`,
                rippetoeTip
            };
        }

        // Rule 4: Last session FAILED (< 3 consecutive failures) → Repeat same weight
        return {
            exerciseId,
            suggestedWeight: lastWeight,
            lastWeight,
            delta: 0,
            status: 'repeat',
            badgeText: 'REPEAT WEIGHT',
            reason: `Missed target reps at ${lastWeight} kg last session (Workout ${lastPerf.workoutType || '?'}) — repeat weight & rest 3–5 min`,
            rippetoeTip
        };
    }

    // Start a new workout session (applies Mark Rippetoe's Starting Strength suggested weights)
    startWorkout(type) {
        const template = WORKOUT_TEMPLATES[type];
        if (!template) throw new Error(`Invalid workout type: ${type}`);

        const exercisesData = template.exercises.map(exId => {
            const ex = this.exercises[exId] || DEFAULT_EXERCISES[exId];
            const suggestion = this.getSuggestedWeight(exId);
            const targetWeight = suggestion ? suggestion.suggestedWeight : ex.currentWeight;

            const sets = [];
            for (let i = 0; i < ex.defaultSets; i++) {
                sets.push({
                    setNumber: i + 1,
                    targetReps: ex.defaultReps,
                    actualReps: ex.defaultReps,
                    weight: targetWeight,
                    completed: false,
                    isWarmup: false
                });
            }

            return {
                exerciseId: exId,
                name: ex.name,
                weight: targetWeight,
                suggestedWeight: targetWeight,
                suggestionStatus: suggestion ? suggestion.status : 'first',
                suggestionBadge: suggestion ? suggestion.badgeText : 'SS WEIGHT',
                suggestionReason: suggestion ? suggestion.reason : '',
                rippetoeTip: suggestion ? suggestion.rippetoeTip : '',
                targetSets: ex.defaultSets,
                targetReps: ex.defaultReps,
                sets: sets,
                completedSuccessfully: false
            };
        });

        this.activeWorkout = {
            id: 'session_' + Date.now(),
            workoutType: type,
            date: new Date().toISOString(),
            currentExerciseIndex: 0,
            currentSetIndex: 0,
            exercises: exercisesData,
            notes: '',
            isFinished: false
        };

        this.saveActiveWorkout();
        return this.activeWorkout;
    }

    getActiveWorkout() {
        return this.activeWorkout;
    }

    clearActiveWorkout() {
        this.activeWorkout = null;
        localStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT);
    }

    // Record a completed set in the active workout
    recordCurrentSet(actualReps, actualWeight) {
        if (!this.activeWorkout) {
            // If activeWorkout is null, initialize recommended workout automatically
            const nextType = this.getNextWorkoutType();
            this.startWorkout(nextType);
        }

        let exIdx = Number(this.activeWorkout.currentExerciseIndex) || 0;
        let setIdx = Number(this.activeWorkout.currentSetIndex) || 0;

        // Bounds safety check on exercise index
        if (exIdx >= this.activeWorkout.exercises.length) {
            exIdx = 0;
            this.activeWorkout.currentExerciseIndex = 0;
        }

        const currentEx = this.activeWorkout.exercises[exIdx];
        if (!currentEx) return null;

        // Bounds safety check on set index
        if (setIdx >= currentEx.sets.length) {
            const firstIncomplete = currentEx.sets.findIndex(s => !s.completed);
            setIdx = firstIncomplete >= 0 ? firstIncomplete : currentEx.sets.length - 1;
            this.activeWorkout.currentSetIndex = setIdx;
        }

        const currentSet = currentEx.sets[setIdx];
        if (currentSet) {
            currentSet.actualReps = Number(actualReps);
            currentSet.weight = Number(actualWeight);
            currentSet.completed = true;
        }

        // Keep currentEx weight synced to working weight
        currentEx.weight = Number(actualWeight);

        // Check if all sets for this exercise are completed
        const allCompleted = currentEx.sets.every(s => s.completed);
        const allMetTarget = currentEx.sets.every(s => s.completed && s.actualReps >= s.targetReps);
        currentEx.completedSuccessfully = allMetTarget;

        let movedToNextExercise = false;
        const completedSetNumber = setIdx + 1;

        // Auto advance set index or exercise index
        if (setIdx + 1 < currentEx.sets.length) {
            this.activeWorkout.currentSetIndex = setIdx + 1;
        } else {
            // Exercise completed; if more exercises exist, move to next
            if (exIdx + 1 < this.activeWorkout.exercises.length) {
                this.activeWorkout.currentExerciseIndex = exIdx + 1;
                this.activeWorkout.currentSetIndex = 0;
                movedToNextExercise = true;
            }
        }

        this.saveActiveWorkout();
        return {
            activeWorkout: this.activeWorkout,
            completedSetNumber: completedSetNumber,
            completedExerciseName: currentEx.name,
            isExerciseDone: allCompleted,
            movedToNextExercise: movedToNextExercise,
            isWorkoutDone: this.isWorkoutComplete()
        };
    }

    // Update weight for the current exercise across remaining sets
    updateExerciseWeight(newWeight) {
        if (!this.activeWorkout) return;
        const exIdx = this.activeWorkout.currentExerciseIndex;
        const currentEx = this.activeWorkout.exercises[exIdx];
        if (!currentEx) return;

        currentEx.weight = Math.max(0, Number(newWeight));
        currentEx.sets.forEach((s, idx) => {
            // Update uncompleted sets with the new weight
            if (!s.completed || idx === this.activeWorkout.currentSetIndex) {
                s.weight = currentEx.weight;
            }
        });

        this.saveActiveWorkout();
    }

    // Check if all sets in all exercises are completed
    isWorkoutComplete() {
        if (!this.activeWorkout) return false;
        return this.activeWorkout.exercises.every(ex => 
            ex.sets.every(s => s.completed)
        );
    }

    // Finish and commit the active workout to history + trigger progression
    finishActiveWorkout() {
        if (!this.activeWorkout) return null;

        const workout = this.activeWorkout;
        workout.isFinished = true;
        workout.date = new Date().toISOString();

        // Calculate total workout volume
        workout.totalVolume = this.calculateWorkoutVolume(workout);

        // Process progression for each exercise
        workout.exercises.forEach(exData => {
            const exId = exData.exerciseId;
            const exDef = this.exercises[exId];
            if (!exDef) return;

            // Working sets only (excluding warmups if any)
            const workingSets = exData.sets.filter(s => !s.isWarmup);
            const success = workingSets.length > 0 && workingSets.every(s => s.completed && s.actualReps >= s.targetReps);
            exData.completedSuccessfully = success;

            if (success) {
                // Progression Rule 1: Increase next working weight
                const increment = exDef.increment || 2.5;
                const nextWeight = (Number(exData.weight) || exDef.currentWeight) + increment;
                exDef.currentWeight = Number(nextWeight.toFixed(2));
                exDef.consecutiveFailures = 0; // reset failures streak
            } else {
                // Progression Rule 2 & 3: Failed repetitions, repeat same weight next time
                exDef.consecutiveFailures = (exDef.consecutiveFailures || 0) + 1;
                // keep current weight
                exDef.currentWeight = Number(exData.weight) || exDef.currentWeight;
            }
        });

        // Save updated exercises progression
        this.saveExercises();
        this._runCloudOp(() => db.upsertExercises(this.exercises));

        // Save session to history (also pushes session & sets to Supabase)
        this.saveSessionRecord(workout);

        // Clear active workout
        this.clearActiveWorkout();

        return workout;
    }

    // Volume Calculations
    calculateSetVolume(set) {
        if (set.isWarmup) return 0;
        return (Number(set.weight) || 0) * (Number(set.actualReps) || 0);
    }

    calculateExerciseVolume(exerciseData) {
        return exerciseData.sets.reduce((sum, set) => {
            if (set.completed && !set.isWarmup) {
                return sum + this.calculateSetVolume(set);
            }
            return sum;
        }, 0);
    }

    calculateWorkoutVolume(session) {
        return session.exercises.reduce((sum, ex) => {
            return sum + this.calculateExerciseVolume(ex);
        }, 0);
    }

    // Get volume for this calendar week (Monday to Sunday)
    getVolumeThisWeek() {
        const now = new Date();
        const startOfWeek = new Date(now);
        // Set to Monday of current week
        const day = startOfWeek.getDay();
        const diff = (day === 0 ? -6 : 1) - day;
        startOfWeek.setDate(startOfWeek.getDate() + diff);
        startOfWeek.setHours(0, 0, 0, 0);

        return this.sessions.reduce((sum, s) => {
            const sDate = new Date(s.date);
            if (sDate >= startOfWeek && sDate <= now) {
                return sum + (s.totalVolume || this.calculateWorkoutVolume(s));
            }
            return sum;
        }, 0);
    }

    // Get volume for this calendar month
    getVolumeThisMonth() {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        return this.sessions.reduce((sum, s) => {
            const sDate = new Date(s.date);
            if (sDate >= startOfMonth && sDate <= now) {
                return sum + (s.totalVolume || this.calculateWorkoutVolume(s));
            }
            return sum;
        }, 0);
    }

    // Get overall accumulated volume across all sessions
    getTotalVolumeAllTime() {
        return this.sessions.reduce((sum, s) => {
            return sum + (s.totalVolume || this.calculateWorkoutVolume(s));
        }, 0);
    }

    // Stats for an individual exercise
    getExerciseStats(exerciseId) {
        const ex = this.exercises[exerciseId] || DEFAULT_EXERCISES[exerciseId];
        const historyData = [];

        // Sessions containing this exercise (sorted oldest to newest for graphing)
        const sortedOldest = [...this.sessions].sort((a, b) => new Date(a.date) - new Date(b.date));

        let highestWeight = ex.startingWeight || 0;
        let successfulSessionsCount = 0;

        sortedOldest.forEach(session => {
            const exRecord = session.exercises.find(e => e.exerciseId === exerciseId);
            if (exRecord && exRecord.sets && exRecord.sets.length > 0) {
                const maxSetWeight = Math.max(...exRecord.sets.map(s => Number(s.weight) || 0));
                if (exRecord.completedSuccessfully) {
                    successfulSessionsCount++;
                    if (maxSetWeight > highestWeight) {
                        highestWeight = maxSetWeight;
                    }
                }
                historyData.push({
                    date: session.date,
                    weight: exRecord.weight || maxSetWeight,
                    success: exRecord.completedSuccessfully,
                    sets: exRecord.sets
                });
            }
        });

        // Use the same unified next-weight suggestion shown on the Workout A/B buttons
        const suggestion = this.getSuggestedWeight(exerciseId);
        const currentWeight = suggestion ? suggestion.suggestedWeight : ex.currentWeight;
        const startingWeight = ex.startingWeight;
        const totalIncrease = Math.max(0, currentWeight - startingWeight);

        return {
            exerciseId,
            name: ex.name,
            currentWeight,
            startingWeight,
            highestWeight,
            totalIncrease,
            successfulSessionsCount,
            totalSessionsCount: historyData.length,
            history: historyData
        };
    }

    // =========================================================================
    // BODY WEIGHT, FAT & MEASUREMENTS (Stored canonically in metric: kg / % / cm)
    // =========================================================================

    getBodyEntries() {
        return [...this.bodyEntries].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    }

    getBodyEntryByDate(dateKey) {
        return this.bodyEntries.find(e => e.date === dateKey || e.id === dateKey) || null;
    }

    getLatestBodyValue(field) {
        const sorted = this.getBodyEntries();
        for (const entry of sorted) {
            if (entry[field] !== null && entry[field] !== undefined && !isNaN(Number(entry[field]))) {
                return { value: Number(entry[field]), date: entry.date };
            }
        }
        return null;
    }

    saveBodyEntry(dateKey, partialValues) {
        const existingIdx = this.bodyEntries.findIndex(e => e.date === dateKey || e.id === dateKey);
        const now = new Date().toISOString();
        const fields = ['weightKg', 'bodyFatPct', 'chestCm', 'waistCm', 'hipsCm'];

        let entry;
        if (existingIdx >= 0) {
            entry = { ...this.bodyEntries[existingIdx], updatedAt: now };
        } else {
            entry = {
                id: dateKey,
                date: dateKey,
                weightKg: null,
                bodyFatPct: null,
                chestCm: null,
                waistCm: null,
                hipsCm: null,
                updatedAt: now
            };
        }

        fields.forEach(f => {
            if (Object.prototype.hasOwnProperty.call(partialValues, f)) {
                const v = partialValues[f];
                entry[f] = (v === null || v === undefined || isNaN(Number(v))) ? null : Number(Number(v).toFixed(2));
            }
        });

        if (existingIdx >= 0) {
            this.bodyEntries[existingIdx] = entry;
        } else {
            this.bodyEntries.unshift(entry);
        }

        this.bodyEntries.sort((a, b) => String(b.date).localeCompare(String(a.date)));
        this.saveBodyEntries();
        this._runCloudOp(() => db.upsertBodyEntry(entry));
        return entry;
    }

    deleteBodyEntry(entryId) {
        this.bodyEntries = this.bodyEntries.filter(e => e.id !== entryId && e.date !== entryId);
        this.saveBodyEntries();
        this._runCloudOp(() => db.deleteBodyEntry(entryId));
    }

    getBodyMetricStats(field) {
        const valid = this.getBodyEntries()
            .filter(e => e[field] !== null && e[field] !== undefined && !isNaN(Number(e[field])))
            .map(e => ({ date: e.date, value: Number(e[field]) }));

        if (valid.length === 0) {
            return { latest: null, starting: null, change: null, count: 0 };
        }

        const latest = valid[0].value;
        const starting = valid[valid.length - 1].value;
        const change = Number((latest - starting).toFixed(2));
        return {
            latest,
            starting,
            change,
            count: valid.length
        };
    }

    // Backup & Restore
    exportData() {
        return JSON.stringify({
            version: 2,
            exportedAt: new Date().toISOString(),
            exercises: this.exercises,
            sessions: this.sessions,
            settings: this.settings,
            bodyEntries: this.bodyEntries
        }, null, 2);
    }

    importData(jsonString) {
        try {
            const data = JSON.parse(jsonString);
            if (!data.exercises || !data.sessions) {
                throw new Error("Invalid backup file: Missing exercises or sessions.");
            }
            this.exercises = data.exercises;
            this.sessions = data.sessions;
            if (data.settings) {
                this.settings = { ...DEFAULT_SETTINGS, ...data.settings };
            }
            if (Array.isArray(data.bodyEntries)) {
                this.bodyEntries = data.bodyEntries;
            }
            this.saveExercises();
            this.saveSessions();
            this.saveSettings();
            this.saveBodyEntries();
            this._runCloudOp(async () => {
                await db.upsertExercises(this.exercises);
                await db.upsertSettings(this.settings);
                for (const s of this.sessions) {
                    await db.upsertSession(s);
                }
                for (const b of this.bodyEntries) {
                    await db.upsertBodyEntry(b);
                }
                return { status: 'ok' };
            });
            return true;
        } catch (e) {
            console.error("Failed to import data:", e);
            throw e;
        }
    }

    resetAllData(syncCloud = false) {
        this.exercises = JSON.parse(JSON.stringify(DEFAULT_EXERCISES));
        this.sessions = [];
        this.bodyEntries = [];
        this.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
        this.activeWorkout = null;
        localStorage.clear();
        this.saveExercises();
        this.saveSessions();
        this.saveBodyEntries();
        this.saveSettings();
        if (syncCloud) {
            this._runCloudOp(async () => {
                const res = await db.clearAllCloudData();
                if (res.status !== 'ok') return res;
                await db.upsertExercises(this.exercises);
                await db.upsertSettings(this.settings);
                return { status: 'ok' };
            });
        }
    }
}

export const store = new Store();
