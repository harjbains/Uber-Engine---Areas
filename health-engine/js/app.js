/**
 * Starting Strength Tracker - Main Application Controller
 */

import { store, DEFAULT_EXERCISES, WORKOUT_TEMPLATES } from './store.js';
import { playTimerCompleteBeep, playClickFeedback } from './audio.js';

class App {
    constructor() {
        this.currentView = 'home';
        this.selectedProgressExercise = 'squat';
        this.timerInterval = null;
        this.timerRemaining = 180;
        this.timerRunning = false;
        
        this.init();
    }

    init() {
        this.applyAccessibilitySettings();
        this.bindEvents();
        this.registerServiceWorker();
        this.renderView('home');

        // Listen for Supabase sync updates
        store.onSyncChange((info) => {
            this.updateSyncStatusUI(info);
            if (info.dataChanged && this.currentView !== 'workout') {
                this.applyAccessibilitySettings();
                this.renderView(this.currentView);
            }
        });

        // Initial automatic sync with Supabase database (like Uber Engine)
        store.syncFromCloud();

        // Also re-sync automatically when phone reconnects to internet
        window.addEventListener('online', () => {
            store.syncFromCloud();
        });

        // Check if there is an in-progress workout on reload
        const active = store.getActiveWorkout();
        if (active) {
            // Highlight workout tab with a dot or badge if workout in progress
            const workoutTab = document.querySelector('.nav-tab[data-view="workout"]');
            if (workoutTab) {
                workoutTab.style.position = 'relative';
            }
        }
    }

    updateSyncStatusUI(info = store.getSyncInfo()) {
        const badge = document.getElementById('header-sync-badge');
        if (badge) {
            badge.className = `sync-pill ${info.status}`;
            if (info.status === 'synced') {
                badge.textContent = 'DB: SYNCED';
            } else if (info.status === 'syncing') {
                badge.textContent = 'DB: SYNCING';
            } else if (info.status === 'setup_needed') {
                badge.textContent = 'DB: SETUP SQL';
            } else if (info.status === 'offline') {
                badge.textContent = 'DB: OFFLINE';
            } else if (info.status === 'error') {
                badge.textContent = 'DB: ERROR';
            } else {
                badge.textContent = 'DB: READY';
            }
        }

        const settingsStatus = document.getElementById('settings-db-status');
        if (settingsStatus) {
            const timeStr = info.lastSyncedAt
                ? ` (${new Date(info.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
                : '';
            settingsStatus.textContent = `${info.message}${timeStr}`;
            if (info.status === 'synced') {
                settingsStatus.style.color = 'var(--accent-green)';
            } else if (info.status === 'syncing') {
                settingsStatus.style.color = 'var(--accent-blue)';
            } else {
                settingsStatus.style.color = 'var(--accent-amber)';
            }
        }
    }

    applyAccessibilitySettings() {
        const settings = store.getSettings();
        if (settings.extraLargeText) {
            document.body.classList.add('accessibility-large');
        } else {
            document.body.classList.remove('accessibility-large');
        }
    }

    // =========================================================================
    // NAVIGATION & VIEW SWITCHING
    // =========================================================================

    bindEvents() {
        // Bottom Navigation Tabs
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const targetView = tab.getAttribute('data-view');
                playClickFeedback();
                this.renderView(targetView);
            });
        });

        // Header Settings Button
        const btnSettings = document.getElementById('btn-open-settings');
        if (btnSettings) {
            btnSettings.addEventListener('click', () => {
                playClickFeedback();
                this.openSettingsModal();
            });
        }

        // Modal Close Buttons
        document.querySelectorAll('[data-close]').forEach(btn => {
            btn.addEventListener('click', () => {
                const modalId = btn.getAttribute('data-close');
                this.closeModal(modalId);
            });
        });

        // Home View Buttons
        document.getElementById('btn-start-workout-a').addEventListener('click', () => {
            playClickFeedback();
            this.handleStartWorkout('A');
        });

        document.getElementById('btn-start-workout-b').addEventListener('click', () => {
            playClickFeedback();
            this.handleStartWorkout('B');
        });

        // Active Workout View Buttons
        document.getElementById('container-weight-click').addEventListener('click', () => {
            playClickFeedback();
            this.openDirectWeightModal();
        });

        document.getElementById('btn-save-direct-weight').addEventListener('click', () => {
            this.saveDirectWeight();
        });

        document.getElementById('btn-weight-minus-25').addEventListener('click', () => this.adjustWeight(-2.5));
        document.getElementById('btn-weight-minus-1').addEventListener('click', () => this.adjustWeight(-1.0));
        document.getElementById('btn-weight-plus-1').addEventListener('click', () => this.adjustWeight(+1.0));
        document.getElementById('btn-weight-plus-25').addEventListener('click', () => this.adjustWeight(+2.5));

        document.getElementById('btn-rep-minus').addEventListener('click', () => this.adjustReps(-1));
        document.getElementById('btn-rep-plus').addEventListener('click', () => this.adjustReps(+1));

        document.getElementById('btn-complete-set').addEventListener('click', () => {
            playClickFeedback();
            this.handleCompleteSet();
        });

        document.getElementById('btn-prev-exercise').addEventListener('click', () => {
            playClickFeedback();
            this.navigateExercise(-1);
        });

        document.getElementById('btn-next-exercise').addEventListener('click', () => {
            playClickFeedback();
            this.navigateExercise(1);
        });

        document.getElementById('btn-finish-workout').addEventListener('click', () => {
            playClickFeedback();
            this.openFinishSummaryModal();
        });

        document.getElementById('btn-confirm-save-finish').addEventListener('click', () => {
            playClickFeedback();
            this.confirmFinishWorkout();
        });

        document.getElementById('btn-substitute-exercise').addEventListener('click', () => {
            playClickFeedback();
            this.openSubstituteModal();
        });

        document.getElementById('btn-accept-deload').addEventListener('click', () => {
            playClickFeedback();
            this.acceptDeload();
        });

        document.getElementById('btn-toggle-warmup').addEventListener('click', () => {
            playClickFeedback();
            this.toggleWarmupCalculator();
        });

        // Rest Timer Modal Controls
        document.getElementById('btn-modal-timer-toggle').addEventListener('click', () => {
            playClickFeedback();
            this.toggleRestTimer();
        });

        document.getElementById('btn-modal-timer-plus30').addEventListener('click', () => {
            playClickFeedback();
            this.addTimerSeconds(30);
        });

        document.getElementById('btn-modal-timer-skip').addEventListener('click', () => {
            playClickFeedback();
            this.skipRestTimer();
        });

        // Start Set Pop-up Modal Dismiss
        document.getElementById('btn-dismiss-start-set').addEventListener('click', () => {
            playClickFeedback();
            this.closeModal('modal-start-set');
        });

        // Settings Modal Events
        document.getElementById('btn-toggle-large-text').addEventListener('click', () => {
            const settings = store.getSettings();
            const newVal = !settings.extraLargeText;
            store.updateSettings({ extraLargeText: newVal });
            this.applyAccessibilitySettings();
            document.getElementById('btn-toggle-large-text').textContent = `EXTRA LARGE TEXT: ${newVal ? 'ON' : 'OFF'}`;
        });

        document.getElementById('select-rest-duration').addEventListener('change', (e) => {
            const sec = parseInt(e.target.value, 10);
            store.updateSettings({ restTimerSeconds: sec });
            if (!this.timerRunning) {
                this.timerRemaining = sec;
                this.updateTimerDisplay();
            }
        });

        const btnSyncNow = document.getElementById('btn-sync-db-now');
        if (btnSyncNow) {
            btnSyncNow.addEventListener('click', async () => {
                playClickFeedback();
                btnSyncNow.disabled = true;
                btnSyncNow.textContent = 'SYNCING...';
                await store.syncFromCloud();
                btnSyncNow.disabled = false;
                btnSyncNow.textContent = 'SYNC WITH DATABASE NOW';
            });
        }

        document.getElementById('btn-export-backup').addEventListener('click', () => {
            this.exportBackupFile();
        });

        document.getElementById('btn-trigger-import').addEventListener('click', () => {
            document.getElementById('file-import-backup').click();
        });

        document.getElementById('file-import-backup').addEventListener('change', (e) => {
            this.handleImportBackup(e);
        });

        document.getElementById('btn-reset-data').addEventListener('click', () => {
            if (confirm("Are you sure you want to reset all workout data and history? This cannot be undone.")) {
                store.resetAllData(true);
                alert("Data has been reset.");
                this.closeModal('modal-settings');
                this.renderView('home');
            }
        });
    }

    renderView(viewName) {
        this.currentView = viewName;

        // Update tabs active state
        document.querySelectorAll('.nav-tab').forEach(tab => {
            if (tab.getAttribute('data-view') === viewName) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });

        // Update view sections visibility
        document.querySelectorAll('.view-section').forEach(sec => {
            sec.classList.remove('active');
        });

        const targetSec = document.getElementById(`view-${viewName}`);
        if (targetSec) {
            targetSec.classList.add('active');
        }

        // Render specific view content
        switch (viewName) {
            case 'home':
                this.renderHomeView();
                break;
            case 'workout':
                this.renderWorkoutView();
                break;
            case 'progress':
                this.renderProgressView();
                break;
            case 'history':
                this.renderHistoryView();
                break;
        }

        window.scrollTo(0, 0);
    }

    openModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('hidden');
    }

    closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    }

    // =========================================================================
    // 1. HOME VIEW LOGIC
    // =========================================================================

    renderHomeView() {
        const nextWorkout = store.getNextWorkoutType();
        const lastSession = store.getLastSession();
        const weeklyVolume = store.getVolumeThisWeek();
        const totalVolume = store.getTotalVolumeAllTime();
        const exercises = store.getExercises();

        // Update Next badge & buttons
        const nextBadge = document.getElementById('home-next-badge');
        nextBadge.textContent = `NEXT: WORKOUT ${nextWorkout}`;

        const btnA = document.getElementById('btn-start-workout-a');
        const btnB = document.getElementById('btn-start-workout-b');

        if (nextWorkout === 'A') {
            btnA.className = 'btn btn-huge-workout recommended';
            btnB.className = 'btn btn-huge-workout standard';
        } else {
            btnA.className = 'btn btn-huge-workout standard';
            btnB.className = 'btn btn-huge-workout recommended';
        }

        // Volume info
        document.getElementById('home-weekly-volume').textContent = `${weeklyVolume.toLocaleString()} KG`;
        document.getElementById('home-total-volume').textContent = `${totalVolume.toLocaleString()} KG`;

        // Last session info
        if (lastSession) {
            document.getElementById('home-last-workout').textContent = `Workout ${lastSession.workoutType}`;
            const sDate = new Date(lastSession.date);
            document.getElementById('home-last-date').textContent = sDate.toLocaleDateString(undefined, {
                weekday: 'short', month: 'short', day: 'numeric'
            });
        } else {
            document.getElementById('home-last-workout').textContent = "None yet";
            document.getElementById('home-last-date').textContent = "-";
        }

        // Current working weights list
        const summaryList = document.getElementById('home-weights-summary');
        summaryList.innerHTML = '';

        const ssLifts = ['squat', 'overhead_press', 'deadlift', 'bench_press', 'power_clean'];
        ssLifts.forEach(id => {
            const ex = exercises[id] || DEFAULT_EXERCISES[id];
            const row = document.createElement('div');
            row.className = 'history-ex-row';
            row.innerHTML = `
                <span style="color: var(--text-white); font-weight: 800;">${ex.name}</span>
                <span class="text-blue" style="font-size: 17px; font-weight: 900;">${ex.currentWeight} KG</span>
            `;
            summaryList.appendChild(row);
        });
    }

    handleStartWorkout(type) {
        const active = store.getActiveWorkout();
        if (active && !active.isFinished) {
            if (active.workoutType !== type) {
                if (!confirm(`You have an in-progress Workout ${active.workoutType}. Discard it and start Workout ${type}?`)) {
                    this.renderView('workout');
                    return;
                }
            } else {
                // Resume in progress
                this.renderView('workout');
                return;
            }
        }

        store.startWorkout(type);
        this.renderView('workout');
    }

    // =========================================================================
    // 2. ACTIVE WORKOUT VIEW LOGIC
    // =========================================================================

    renderWorkoutView() {
        let active = store.getActiveWorkout();
        if (!active || active.isFinished) {
            // If no workout active, start the recommended one
            const nextType = store.getNextWorkoutType();
            active = store.startWorkout(nextType);
        }

        const currentEx = active.exercises[active.currentExerciseIndex];
        if (!currentEx) return;

        const currentSet = currentEx.sets[active.currentSetIndex] || currentEx.sets[0];

        // Update header & exercise counter
        document.getElementById('active-workout-name').textContent = `WORKOUT ${active.workoutType}`;
        document.getElementById('active-exercise-progress-text').textContent = 
            `Exercise ${active.currentExerciseIndex + 1} of ${active.exercises.length}`;

        // Dynamic Exercise Card Color Theme
        const cardEl = document.getElementById('active-exercise-card');
        if (cardEl) {
            cardEl.className = `exercise-focus-card card-theme-${currentEx.exerciseId}`;
        }

        // Exercise Name & Set Indicator
        document.getElementById('active-ex-name').textContent = currentEx.name;
        document.getElementById('active-set-badge').textContent = 
            `SET ${active.currentSetIndex + 1} OF ${currentEx.sets.length}`;

        // Giant Weight Display
        const weight = currentSet.weight || currentEx.weight;
        document.getElementById('active-weight-num').textContent = Number(weight).toFixed(weight % 1 === 0 ? 0 : 1);

        // Target Reps & Stepper Value
        document.getElementById('active-target-reps-text').textContent = 
            `Prescribed: ${currentSet.targetReps} reps`;
        document.getElementById('active-rep-val').textContent = currentSet.actualReps || currentSet.targetReps;

        // Complete Set Button text (clean & single-line)
        const btnComplete = document.getElementById('btn-complete-set');
        if (btnComplete) {
            btnComplete.innerHTML = `✓ COMPLETE SET`;
        }

        // Render Sets Matrix
        this.renderSetsMatrix(currentEx, active.currentSetIndex);

        // Previous Performance Info
        const lastPerf = store.getLastExercisePerformance(currentEx.exerciseId);
        const prevBox = document.getElementById('active-prev-performance');
        if (lastPerf) {
            const repsStr = lastPerf.sets.map(s => s.actualReps).join(' - ');
            const dateStr = new Date(lastPerf.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            prevBox.innerHTML = `<strong>${lastPerf.weight} KG</strong> &bull; Reps: [${repsStr}] &bull; <span class="${lastPerf.completedSuccessfully ? 'text-green' : 'text-amber'}">${lastPerf.completedSuccessfully ? 'Success' : 'Missed reps'}</span> (${dateStr})`;
        } else {
            prevBox.textContent = 'First recorded session for this exercise';
        }

        // Deload Recommendation Banner
        const deloadInfo = store.getDeloadRecommendation(currentEx.exerciseId);
        const deloadBanner = document.getElementById('workout-deload-banner');
        if (deloadInfo) {
            deloadBanner.style.display = 'block';
            document.getElementById('workout-deload-text').textContent = 
                `${deloadInfo.failures} consecutive sessions missed. Suggested deload to ${deloadInfo.suggestedWeight} KG (-10%) to reset and rebuild.`;
        } else {
            deloadBanner.style.display = 'none';
        }

        // Warmup Calculator
        this.renderWarmupCalculator(currentEx.exerciseId, weight);

        // Initialize Rest Timer default if not currently running
        if (!this.timerRunning) {
            const settings = store.getSettings();
            this.timerRemaining = settings.restTimerSeconds || 180;
            this.updateTimerDisplay();
        }
    }

    renderSetsMatrix(currentEx, activeSetIndex) {
        const matrixContainer = document.getElementById('active-sets-matrix');
        matrixContainer.innerHTML = '';

        currentEx.sets.forEach((set, idx) => {
            const chip = document.createElement('div');
            let statusClass = '';
            if (set.completed) {
                statusClass = 'completed';
            } else if (idx === activeSetIndex) {
                statusClass = 'active';
            }
            chip.className = `matrix-set-chip ${statusClass}`;
            chip.innerHTML = `
                <div class="matrix-set-num">SET ${idx + 1}</div>
                <div class="matrix-set-val">${set.completed ? '✓ ' + set.actualReps : set.targetReps}</div>
            `;
            // Clicking a set chip allows switching directly to inspect or edit that set
            chip.addEventListener('click', () => {
                const active = store.getActiveWorkout();
                active.currentSetIndex = idx;
                store.saveActiveWorkout();
                playClickFeedback();
                this.renderWorkoutView();
            });
            matrixContainer.appendChild(chip);
        });
    }

    adjustWeight(delta) {
        playClickFeedback();
        const active = store.getActiveWorkout();
        if (!active) return;

        const currentEx = active.exercises[active.currentExerciseIndex];
        const currentSet = currentEx.sets[active.currentSetIndex];
        const currentWeight = Number(currentSet.weight || currentEx.weight);
        const newWeight = Math.max(0, currentWeight + delta);

        store.updateExerciseWeight(newWeight);
        this.renderWorkoutView();
    }

    openDirectWeightModal() {
        const active = store.getActiveWorkout();
        if (!active) return;
        const currentEx = active.exercises[active.currentExerciseIndex];
        const currentSet = currentEx.sets[active.currentSetIndex];
        const weight = currentSet.weight || currentEx.weight;

        document.getElementById('input-direct-weight').value = weight;
        this.openModal('modal-edit-weight');
    }

    saveDirectWeight() {
        const val = parseFloat(document.getElementById('input-direct-weight').value);
        if (!isNaN(val) && val >= 0) {
            store.updateExerciseWeight(val);
            this.closeModal('modal-edit-weight');
            this.renderWorkoutView();
        }
    }

    adjustReps(delta) {
        playClickFeedback();
        const repValEl = document.getElementById('active-rep-val');
        let currentReps = parseInt(repValEl.textContent, 10) || 5;
        let newReps = Math.max(0, currentReps + delta);
        repValEl.textContent = newReps;

        const active = store.getActiveWorkout();
        if (active) {
            const currentEx = active.exercises[active.currentExerciseIndex];
            const currentSet = currentEx.sets[active.currentSetIndex];
            if (currentSet) {
                currentSet.actualReps = newReps;
                store.saveActiveWorkout();
            }
        }
    }

    showToast(msg) {
        let toast = document.getElementById('app-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'app-toast';
            toast.className = 'set-toast';
            document.body.appendChild(toast);
        }
        toast.textContent = msg;
        toast.classList.add('show');
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => {
            toast.classList.remove('show');
        }, 2200);
    }

    handleCompleteSet() {
        try {
            playClickFeedback();

            const repValEl = document.getElementById('active-rep-val');
            const weightValEl = document.getElementById('active-weight-num');
            const repVal = parseInt(repValEl ? repValEl.textContent : '5', 10) || 5;
            const weightVal = parseFloat(weightValEl ? weightValEl.textContent : '0') || 0;

            const result = store.recordCurrentSet(repVal, weightVal);
            if (!result) return;

            // Visual feedback flash on button
            const btnComplete = document.getElementById('btn-complete-set');
            if (btnComplete) {
                btnComplete.classList.add('just-saved');
                btnComplete.innerHTML = `✓ SAVED!`;
                setTimeout(() => {
                    btnComplete.classList.remove('just-saved');
                    btnComplete.innerHTML = `✓ COMPLETE SET`;
                }, 500);
            }

            // Check if entire workout is finished
            if (result.isWorkoutDone) {
                setTimeout(() => {
                    this.openFinishSummaryModal();
                }, 350);
                return;
            }

            // Open Rest Timer Modal & start countdown
            this.openRestTimerModal(result);

        } catch (err) {
            console.error("Error in handleCompleteSet:", err);
            alert("Error recording set: " + err.message);
        }
    }

    openRestTimerModal(result) {
        const active = store.getActiveWorkout();
        if (!active) return;

        const currentEx = active.exercises[active.currentExerciseIndex];
        const nextSetNum = active.currentSetIndex + 1;
        const totalSets = currentEx.sets.length;
        const weight = currentEx.weight;

        // Preview next set
        const previewEl = document.getElementById('modal-timer-next-preview');
        if (previewEl) {
            previewEl.textContent = `Next: ${currentEx.name.toUpperCase()} • Set ${nextSetNum} of ${totalSets} (${weight} KG)`;
        }

        // Open Rest Timer Modal
        this.openModal('modal-rest-timer');

        // Start countdown
        this.startRestTimer();
    }

    navigateExercise(direction) {
        const active = store.getActiveWorkout();
        if (!active) return;

        const newIndex = active.currentExerciseIndex + direction;
        if (newIndex >= 0 && newIndex < active.exercises.length) {
            active.currentExerciseIndex = newIndex;
            active.currentSetIndex = 0;
            store.saveActiveWorkout();
            this.renderWorkoutView();
        }
    }

    openSubstituteModal() {
        const active = store.getActiveWorkout();
        if (!active) return;

        const currentEx = active.exercises[active.currentExerciseIndex];
        const list = document.getElementById('substitute-options-list');
        list.innerHTML = '';

        const allExercises = store.getExercises();
        Object.values(allExercises).forEach(ex => {
            if (ex.id !== currentEx.exerciseId) {
                const btn = document.createElement('button');
                btn.className = 'btn btn-secondary';
                btn.textContent = `Replace with ${ex.name} (${ex.currentWeight} KG)`;
                btn.addEventListener('click', () => {
                    this.substituteExercise(ex.id);
                    this.closeModal('modal-substitute');
                });
                list.appendChild(btn);
            }
        });

        this.openModal('modal-substitute');
    }

    substituteExercise(newExId) {
        const active = store.getActiveWorkout();
        if (!active) return;

        const newExDef = store.getExercise(newExId) || DEFAULT_EXERCISES[newExId];
        const sets = [];
        for (let i = 0; i < newExDef.defaultSets; i++) {
            sets.push({
                setNumber: i + 1,
                targetReps: newExDef.defaultReps,
                actualReps: newExDef.defaultReps,
                weight: newExDef.currentWeight,
                completed: false,
                isWarmup: false
            });
        }

        active.exercises[active.currentExerciseIndex] = {
            exerciseId: newExId,
            name: newExDef.name,
            weight: newExDef.currentWeight,
            targetSets: newExDef.defaultSets,
            targetReps: newExDef.defaultReps,
            sets: sets,
            completedSuccessfully: false
        };

        active.currentSetIndex = 0;
        store.saveActiveWorkout();
        this.renderWorkoutView();
    }

    acceptDeload() {
        const active = store.getActiveWorkout();
        if (!active) return;
        const currentEx = active.exercises[active.currentExerciseIndex];
        const deloadInfo = store.getDeloadRecommendation(currentEx.exerciseId);
        if (deloadInfo) {
            store.updateExerciseWeight(deloadInfo.suggestedWeight);
            // Reset consecutive failures in definition
            store.updateExercise(currentEx.exerciseId, { consecutiveFailures: 0 });
            this.renderWorkoutView();
        }
    }

    renderWarmupCalculator(exerciseId, workingWeight) {
        const list = document.getElementById('warmup-list');
        list.innerHTML = '';

        const barWeight = 20; // 20 kg standard Olympic barbell
        const w = Number(workingWeight) || 0;

        if (w <= barWeight) {
            list.innerHTML = `<div class="warmup-row"><span>Working weight is at or below bar weight. Warm up with empty bar: 2 sets × 5 reps (20 KG).</span></div>`;
            return;
        }

        // Standard Starting Strength warm-up sets
        // 2x5 @ 20kg
        // 1x5 @ 40%
        // 1x3 @ 60%
        // 1x2 @ 80%
        const warmups = [
            { sets: '2 × 5', weight: barWeight, pct: 'Empty Bar' },
            { sets: '1 × 5', weight: Math.round((w * 0.4) / 2.5) * 2.5, pct: '40%' },
            { sets: '1 × 3', weight: Math.round((w * 0.6) / 2.5) * 2.5, pct: '60%' },
            { sets: '1 × 2', weight: Math.round((w * 0.8) / 2.5) * 2.5, pct: '80%' }
        ];

        warmups.forEach(step => {
            const actualWeight = Math.max(barWeight, step.weight);
            const row = document.createElement('div');
            row.className = 'warmup-row';
            row.innerHTML = `
                <span>${step.sets} @ <strong>${actualWeight} KG</strong></span>
                <span style="color: var(--accent-blue);">${step.pct}</span>
            `;
            list.appendChild(row);
        });
    }

    toggleWarmupCalculator() {
        const list = document.getElementById('warmup-list');
        const arrow = document.getElementById('warmup-toggle-arrow');
        if (list.style.display === 'none') {
            list.style.display = 'flex';
            arrow.textContent = '▲';
        } else {
            list.style.display = 'none';
            arrow.textContent = '▼';
        }
    }

    // =========================================================================
    // REST TIMER LOGIC & AUTOMATIC ADVANCE MODAL
    // =========================================================================

    startRestTimer() {
        this.stopRestTimer();
        const settings = store.getSettings();
        this.timerRemaining = settings.restTimerSeconds || 180;
        this.timerRunning = true;
        this.updateTimerDisplay();

        const toggleBtn = document.getElementById('btn-modal-timer-toggle');
        if (toggleBtn) toggleBtn.textContent = 'PAUSE';

        this.timerInterval = setInterval(() => {
            this.timerRemaining--;
            if (this.timerRemaining <= 0) {
                this.timerRemaining = 0;
                this.updateTimerDisplay();
                this.stopRestTimer();
                playTimerCompleteBeep();
                this.finishRestInterval();
            } else {
                this.updateTimerDisplay();
            }
        }, 1000);
    }

    toggleRestTimer() {
        const toggleBtn = document.getElementById('btn-modal-timer-toggle');
        if (this.timerRunning) {
            // Pause
            clearInterval(this.timerInterval);
            this.timerRunning = false;
            if (toggleBtn) toggleBtn.textContent = 'RESUME';
        } else {
            // Resume or start
            if (this.timerRemaining <= 0) {
                const settings = store.getSettings();
                this.timerRemaining = settings.restTimerSeconds || 180;
            }
            this.timerRunning = true;
            if (toggleBtn) toggleBtn.textContent = 'PAUSE';

            this.timerInterval = setInterval(() => {
                this.timerRemaining--;
                if (this.timerRemaining <= 0) {
                    this.timerRemaining = 0;
                    this.updateTimerDisplay();
                    this.stopRestTimer();
                    playTimerCompleteBeep();
                    this.finishRestInterval();
                } else {
                    this.updateTimerDisplay();
                }
            }, 1000);
        }
    }

    skipRestTimer() {
        this.stopRestTimer();
        this.finishRestInterval();
    }

    finishRestInterval() {
        this.closeModal('modal-rest-timer');

        // Automatically advance the view to next set/exercise
        this.renderWorkoutView();

        // Show pop-up modal: START SET X
        const active = store.getActiveWorkout();
        if (!active) return;
        const currentEx = active.exercises[active.currentExerciseIndex];
        const nextSetNum = active.currentSetIndex + 1;
        const currentSet = currentEx.sets[active.currentSetIndex] || currentEx.sets[0];

        const titleEl = document.getElementById('start-set-title');
        const exEl = document.getElementById('start-set-exercise');
        const targetEl = document.getElementById('start-set-target');

        if (titleEl) titleEl.textContent = `START SET ${nextSetNum}`;
        if (exEl) exEl.textContent = currentEx.name;
        if (targetEl) targetEl.textContent = `${currentSet.weight || currentEx.weight} KG • ${currentSet.targetReps} REPS`;

        this.openModal('modal-start-set');
    }

    stopRestTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
        this.timerRunning = false;
        const toggleBtn = document.getElementById('btn-modal-timer-toggle');
        if (toggleBtn) toggleBtn.textContent = 'START';
    }

    addTimerSeconds(sec) {
        this.timerRemaining += sec;
        this.updateTimerDisplay();
    }

    updateTimerDisplay() {
        const mins = Math.floor(this.timerRemaining / 60);
        const secs = this.timerRemaining % 60;
        const display = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        const displayEl = document.getElementById('modal-rest-timer-display');
        if (displayEl) displayEl.textContent = display;
    }

    // =========================================================================
    // WORKOUT FINISH / SUMMARY
    // =========================================================================

    openFinishSummaryModal() {
        const active = store.getActiveWorkout();
        if (!active) return;

        const volume = store.calculateWorkoutVolume(active);
        document.getElementById('summary-total-volume').textContent = `${volume.toLocaleString()} KG`;

        const notesContainer = document.getElementById('summary-progression-notes');
        notesContainer.innerHTML = '';

        active.exercises.forEach(ex => {
            const exDef = store.getExercise(ex.exerciseId) || DEFAULT_EXERCISES[ex.exerciseId];
            const workingSets = ex.sets.filter(s => !s.isWarmup);
            const success = workingSets.every(s => s.completed && s.actualReps >= s.targetReps);
            const inc = exDef.increment || 2.5;

            const card = document.createElement('div');
            card.style.background = 'var(--bg-input)';
            card.style.padding = '10px 14px';
            card.style.borderRadius = '8px';
            card.style.marginBottom = '8px';

            if (success) {
                const nextW = (Number(ex.weight) || exDef.currentWeight) + inc;
                card.innerHTML = `
                    <div style="font-weight: 800; color: var(--text-white);">${ex.name}</div>
                    <div style="font-size: 14px; font-weight: 700; color: var(--accent-green);">
                        ✓ All sets complete! Suggested next weight: ${nextW} KG (+${inc} KG)
                    </div>
                `;
            } else {
                card.innerHTML = `
                    <div style="font-weight: 800; color: var(--text-white);">${ex.name}</div>
                    <div style="font-size: 14px; font-weight: 700; color: var(--accent-amber);">
                        ⚠️ Target reps missed. Repeat ${ex.weight} KG next session.
                    </div>
                `;
            }
            notesContainer.appendChild(card);
        });

        this.openModal('modal-finish-summary');
    }

    confirmFinishWorkout() {
        this.stopRestTimer();
        store.finishActiveWorkout();
        this.closeModal('modal-finish-summary');
        this.renderView('home');
    }

    // =========================================================================
    // 3. PROGRESS VIEW LOGIC & HIGH CONTRAST SVG CHARTS
    // =========================================================================

    renderProgressView() {
        // Render Exercise selector chips
        const chipsContainer = document.getElementById('progress-exercise-chips');
        chipsContainer.innerHTML = '';

        const exercises = store.getExercises();
        const orderedIds = ['squat', 'bench_press', 'overhead_press', 'deadlift', 'power_clean'];
        orderedIds.forEach(id => {
            const ex = exercises[id];
            if (!ex) return;
            const btn = document.createElement('button');
            btn.className = `btn-chip ${ex.id === this.selectedProgressExercise ? 'active' : ''}`;
            btn.textContent = ex.name;
            btn.addEventListener('click', () => {
                playClickFeedback();
                this.selectedProgressExercise = ex.id;
                this.renderProgressView();
            });
            chipsContainer.appendChild(btn);
        });

        // Get Stats for upper section summary
        const stats = store.getExerciseStats(this.selectedProgressExercise);
        document.getElementById('progress-ex-name').textContent = `${stats.name.toUpperCase()} PROGRESS`;
        const exDef = store.getExercise(this.selectedProgressExercise);
        document.getElementById('progress-ex-increment').textContent = `+${exDef.increment} KG / SESSION`;

        document.getElementById('progress-curr-weight').textContent = `${stats.currentWeight} KG`;
        document.getElementById('progress-start-weight').textContent = `${stats.startingWeight} KG`;
        document.getElementById('progress-max-weight').textContent = `${stats.highestWeight} KG`;
        document.getElementById('progress-total-gain').textContent = `+${stats.totalIncrease} KG`;

        // Render simple chronological session list (replaces graphs)
        this.renderProgressHistoryList(stats);
    }

    renderProgressHistoryList(stats) {
        const container = document.getElementById('progress-exercise-history-list');
        const countEl = document.getElementById('progress-list-count');
        const history = [...stats.history].reverse(); // Most recent first

        if (countEl) {
            countEl.textContent = `${history.length} Session${history.length === 1 ? '' : 's'}`;
        }

        if (!history || history.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="padding: 24px 12px;">
                    <div class="empty-state-icon" style="font-size: 36px; margin-bottom: 8px;">📋</div>
                    <div class="empty-state-text" style="font-size: 15px;">No recorded sessions for ${stats.name} yet. Complete a workout to log history.</div>
                </div>
            `;
            return;
        }

        container.innerHTML = '';
        history.forEach(item => {
            const dateObj = new Date(item.date);
            const dateStr = dateObj.toLocaleDateString(undefined, {
                weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
            });

            const repsStr = item.sets.map(s => s.actualReps).join(', ');
            const totalReps = item.sets.reduce((sum, s) => sum + (Number(s.actualReps) || 0), 0);
            const volume = item.sets.reduce((sum, s) => sum + ((Number(s.weight) || 0) * (Number(s.actualReps) || 0)), 0);

            const row = document.createElement('div');
            row.className = 'progress-log-item';
            row.innerHTML = `
                <div class="progress-log-header">
                    <span class="progress-log-date">${dateStr}</span>
                    <span class="progress-log-weight">${item.weight} KG</span>
                </div>
                <div class="progress-log-details">
                    <span class="progress-log-reps">${item.sets.length} sets: [${repsStr}] reps</span>
                    <span class="progress-log-badge ${item.success ? 'success' : 'missed'}">
                        ${item.success ? '✓ PASSED' : '⚠️ MISSED'}
                    </span>
                </div>
                <div class="progress-log-volume">Lifted: ${volume.toLocaleString()} KG (${totalReps} total reps)</div>
            `;
            container.appendChild(row);
        });
    }

    // =========================================================================
    // 4. HISTORY VIEW LOGIC
    // =========================================================================

    renderHistoryView() {
        const sessions = store.getSessions();
        const container = document.getElementById('history-list');
        document.getElementById('history-total-count').textContent = `${sessions.length} Sessions Logged`;
        container.innerHTML = '';

        if (sessions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📜</div>
                    <div class="empty-state-text">No workout history yet. Complete a workout to see it recorded here.</div>
                </div>
            `;
            return;
        }

        sessions.forEach(session => {
            const card = document.createElement('div');
            card.className = 'history-card';

            const sDate = new Date(session.date);
            const dateFormatted = sDate.toLocaleDateString(undefined, {
                weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
            });

            const vol = session.totalVolume || store.calculateWorkoutVolume(session);

            let exercisesSummaryHtml = '';
            session.exercises.forEach(ex => {
                const repsStr = ex.sets.map(s => s.actualReps).join(' - ');
                exercisesSummaryHtml += `
                    <div class="history-ex-row">
                        <span style="color: var(--text-white);">${ex.name}</span>
                        <span style="color: var(--accent-blue); font-weight: 800;">${ex.weight} KG &bull; [${repsStr}]</span>
                    </div>
                `;
            });

            card.innerHTML = `
                <div class="history-card-header">
                    <div class="history-workout-title">WORKOUT ${session.workoutType}</div>
                    <div class="history-workout-date">${dateFormatted}</div>
                </div>
                <div class="history-exercises-summary">
                    ${exercisesSummaryHtml}
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px;">
                    <span class="history-volume-badge">Volume: ${vol.toLocaleString()} KG</span>
                    <span style="color: var(--text-muted); font-size: 13px; font-weight: 700;">Tap to view &bull;</span>
                </div>
            `;

            card.addEventListener('click', () => {
                playClickFeedback();
                this.openSessionDetailModal(session.id);
            });

            container.appendChild(card);
        });
    }

    openSessionDetailModal(sessionId) {
        const session = store.getSessionById(sessionId);
        if (!session) return;

        document.getElementById('detail-session-title').textContent = `WORKOUT ${session.workoutType}`;
        const sDate = new Date(session.date);
        document.getElementById('detail-session-date').textContent = sDate.toLocaleString(undefined, {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        const exContainer = document.getElementById('detail-session-exercises');
        exContainer.innerHTML = '';

        session.exercises.forEach(ex => {
            const exBox = document.createElement('div');
            exBox.style.background = 'var(--bg-input)';
            exBox.style.padding = '14px';
            exBox.style.borderRadius = '12px';
            exBox.style.border = '1px solid var(--border-color)';

            let setsRowsHtml = '';
            ex.sets.forEach((set, sIdx) => {
                setsRowsHtml += `
                    <div style="display: flex; justify-content: space-between; font-size: 14px; margin-top: 4px;">
                        <span style="color: var(--text-muted);">Set ${sIdx + 1}</span>
                        <span style="font-weight: 800; color: ${set.actualReps >= set.targetReps ? 'var(--accent-green)' : 'var(--accent-amber)'};">
                            ${set.weight} KG × ${set.actualReps} reps
                        </span>
                    </div>
                `;
            });

            exBox.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <span style="font-size: 17px; font-weight: 900; color: var(--text-white);">${ex.name}</span>
                    <span style="font-size: 15px; font-weight: 800; color: var(--accent-blue);">${ex.weight} KG</span>
                </div>
                ${setsRowsHtml}
            `;
            exContainer.appendChild(exBox);
        });

        // Set up delete button
        const btnDelete = document.getElementById('btn-delete-session');
        btnDelete.onclick = () => {
            if (confirm("Are you sure you want to delete this historical session record?")) {
                store.deleteSessionRecord(sessionId);
                this.closeModal('modal-session-detail');
                this.renderHistoryView();
            }
        };

        this.openModal('modal-session-detail');
    }

    // =========================================================================
    // SETTINGS MODAL & BACKUP/RESTORE
    // =========================================================================

    openSettingsModal() {
        const settings = store.getSettings();
        document.getElementById('btn-toggle-large-text').textContent = 
            `EXTRA LARGE TEXT: ${settings.extraLargeText ? 'ON' : 'OFF'}`;

        const selectRest = document.getElementById('select-rest-duration');
        selectRest.value = String(settings.restTimerSeconds || 180);

        // Populate increments list
        const incList = document.getElementById('settings-increments-list');
        incList.innerHTML = '';

        const exercises = store.getExercises();
        Object.values(exercises).forEach(ex => {
            const row = document.createElement('div');
            row.style.display = 'flex';
            row.style.justifyContent = 'space-between';
            row.style.alignItems = 'center';
            row.innerHTML = `
                <span style="font-weight: 800; font-size: 15px; color: var(--text-white);">${ex.name}</span>
                <div style="display: flex; align-items: center; gap: 8px;">
                    <input type="number" step="0.5" min="0.5" max="10" value="${ex.increment}" 
                           data-inc-ex="${ex.id}" class="form-input" 
                           style="width: 80px; min-height: 40px; padding: 6px; text-align: center; font-size: 16px;">
                    <span style="font-size: 14px; font-weight: 700; color: var(--text-muted);">KG</span>
                </div>
            `;
            const input = row.querySelector('input');
            input.addEventListener('change', (e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val) && val > 0) {
                    store.updateExercise(ex.id, { increment: val });
                }
            });
            incList.appendChild(row);
        });

        this.updateSyncStatusUI();
        this.openModal('modal-settings');
    }

    exportBackupFile() {
        try {
            const dataStr = store.exportData();
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const dateStr = new Date().toISOString().slice(0, 10);
            a.href = url;
            a.download = `starting-strength-backup-${dateStr}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (e) {
            alert("Export failed: " + e.message);
        }
    }

    handleImportBackup(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                store.importData(event.target.result);
                alert("Data backup restored successfully!");
                this.closeModal('modal-settings');
                this.renderView('home');
            } catch (err) {
                alert("Restore failed: Invalid backup file structure.");
            }
        };
        reader.readAsText(file);
    }

    // =========================================================================
    // SERVICE WORKER REGISTRATION (OFFLINE SUPPORT)
    // =========================================================================

    registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('./sw.js').catch(err => {
                    console.log('SW registration not available or running on non-HTTPS/localhost');
                });
            });
        }
    }
}

// Start application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.startingStrengthApp = new App();
});
