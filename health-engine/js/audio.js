/**
 * Starting Strength Audio & Vibration helper
 * Uses Web Audio API for sound cues (100% offline, zero asset dependencies)
 */

let audioCtx = null;

function getAudioContext() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            audioCtx = new AudioContextClass();
        }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

export function playTimerCompleteBeep() {
    try {
        const ctx = getAudioContext();
        if (!ctx) return;

        // Play 3 short ascending beeps (880Hz, 1100Hz, 1320Hz)
        const beeps = [
            { freq: 880, start: 0, duration: 0.15 },
            { freq: 1100, start: 0.2, duration: 0.15 },
            { freq: 1320, start: 0.4, duration: 0.35 }
        ];

        beeps.forEach(({ freq, start, duration }) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, ctx.currentTime + start);

            gain.gain.setValueAtTime(0.3, ctx.currentTime + start);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(ctx.currentTime + start);
            osc.stop(ctx.currentTime + start + duration);
        });

        // Trigger vibration if supported on Android
        if ('vibrate' in navigator) {
            navigator.vibrate([200, 100, 200, 100, 400]);
        }
    } catch (e) {
        console.warn("Audio cue error:", e);
    }
}

export function playClickFeedback() {
    try {
        if ('vibrate' in navigator) {
            navigator.vibrate(20);
        }
    } catch (e) {}
}
