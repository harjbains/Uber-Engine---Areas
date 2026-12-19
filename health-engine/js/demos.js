/**
 * Original animated exercise demos: a simple side-view figure drawn in SVG that moves
 * between a start and an end pose. No downloads, works offline, no rate limits.
 *
 * Angles are in degrees for a direction: 0 = down, 90 = forward (right), 180 = up, 270 = back.
 * Arms are relative to the torso unless the pose sets armsAbs. Legs are absolute.
 * Stored on an exercise (optional) as mediaUrl "demo:<template>".
 */

const NS = 'http://www.w3.org/2000/svg';
const L = { torso: 44, upper: 24, fore: 22, thigh: 34, shin: 34, foot: 11, neck: 12, head: 9 };
const GROUND = 134;

const d = (a) => [Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)];
const add = (p, a, len) => { const v = d(a); return [p[0] + v[0] * len, p[1] + v[1] * len]; };

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------

const STAND = { foot: [100, GROUND], torso: 180, legs: [[0, 0], [0, 0]], arms: [[0, 0], [0, 0]] };
const pose = (over) => ({ ...STAND, ...over });
const both = (a) => [a, a];

const BENCH = { type: 'bench', x: 48, y: 100, w: 96, h: 7 };
const SEAT = { type: 'bench', x: 70, y: 102, w: 44, h: 7 };

export const DEMO_TEMPLATES = {
    squat: {
        label: 'Barbell back squat', eq: 'barbell', eqAt: 'shoulder', eqOne: true,
        a: pose({ arms: both([330, 190]) }),
        b: pose({ torso: 142, legs: both([95, -30]), arms: both([330, 190]) })
    },
    goblet_squat: {
        label: 'Goblet squat', eq: 'dumbbell', eqOne: true,
        a: pose({ arms: both([25, 165]) }),
        b: pose({ torso: 158, legs: both([95, -28]), arms: both([25, 165]) })
    },
    split_squat: {
        label: 'Split squat', eq: 'dumbbell', props: [{ type: 'box', x: 34, y: 112, w: 26, h: 22 }],
        a: pose({ foot: [112, GROUND], legs: [[25, -8], [312, 262]] }),
        b: pose({ foot: [112, GROUND], legs: [[88, -12], [345, 270]] })
    },
    lunge: {
        label: 'Reverse lunge', eq: 'dumbbell',
        a: pose({ foot: [104, GROUND] }),
        b: pose({ foot: [104, GROUND], legs: [[85, -5], [348, 272]] })
    },
    step_up: {
        label: 'Step-up', eq: 'dumbbell', props: [{ type: 'box', x: 96, y: 108, w: 46, h: 26 }],
        a: pose({ foot: [122, 108], legs: [[70, -25], [345, 0]] }),
        b: pose({ foot: [122, 108], legs: [[0, 0], [20, 340]] })
    },
    deadlift: {
        label: 'Deadlift', eq: 'barbell',
        a: pose({ torso: 112, legs: both([62, -25]), arms: both([0, 0]), armsAbs: true }),
        b: pose({ arms: both([0, 0]), armsAbs: true })
    },
    rdl: {
        label: 'Romanian deadlift', eq: 'dumbbell',
        a: pose({ arms: both([0, 0]), armsAbs: true }),
        b: pose({ torso: 100, legs: both([18, -8]), arms: both([0, 0]), armsAbs: true })
    },
    power_clean: {
        label: 'Power clean', eq: 'barbell',
        a: pose({ torso: 112, legs: both([62, -25]), arms: both([0, 0]), armsAbs: true }),
        b: pose({ legs: both([25, -12]), arms: both([25, 170]) })
    },
    bench_press: {
        label: 'Bench press', eq: 'barbell', props: [BENCH],
        a: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: both([180, 180]), armsAbs: true },
        b: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: both([28, 172]), armsAbs: true }
    },
    incline_press: {
        label: 'Incline press', eq: 'dumbbell', props: [{ type: 'incline', x: 66, y: 100 }],
        a: { hip: [112, 96], torso: 238, legs: both([88, 0]), arms: both([150, 150]), armsAbs: true },
        b: { hip: [112, 96], torso: 238, legs: both([88, 0]), arms: both([20, 160]), armsAbs: true }
    },
    db_fly: {
        label: 'Dumbbell fly', eq: 'dumbbell', props: [BENCH],
        a: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: both([180, 180]), armsAbs: true },
        b: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: [[238, 250], [122, 110]], armsAbs: true }
    },
    pullover: {
        label: 'Dumbbell pullover', eq: 'dumbbell', eqOne: true, props: [BENCH],
        a: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: both([180, 180]), armsAbs: true },
        b: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: both([262, 268]), armsAbs: true }
    },
    overhead_press: {
        label: 'Overhead press', eq: 'barbell',
        a: pose({ arms: both([45, 168]) }),
        b: pose({ arms: both([176, 180]) })
    },
    seated_press: {
        label: 'Seated shoulder press', eq: 'dumbbell', props: [SEAT],
        a: { hip: [92, 98], torso: 180, legs: both([90, 0]), arms: both([60, 178]) },
        b: { hip: [92, 98], torso: 180, legs: both([90, 0]), arms: both([172, 180]) }
    },
    lateral_raise: {
        label: 'Lateral raise', eq: 'dumbbell',
        a: pose({ arms: [[8, 8], [352, 352]] }),
        b: pose({ arms: [[80, 86], [100, 94]] })
    },
    front_raise: {
        label: 'Front raise', eq: 'dumbbell',
        a: pose({ arms: both([4, 4]) }),
        b: pose({ arms: both([94, 94]) })
    },
    rear_delt_fly: {
        label: 'Rear delt fly', eq: 'dumbbell',
        a: pose({ torso: 108, legs: both([22, -10]), arms: both([0, 0]), armsAbs: true }),
        b: pose({ torso: 108, legs: both([22, -10]), arms: [[160, 168], [200, 192]], armsAbs: true })
    },
    barbell_row: {
        label: 'Bent-over row', eq: 'barbell',
        a: pose({ torso: 112, legs: both([28, -14]), arms: both([0, 0]), armsAbs: true }),
        b: pose({ torso: 112, legs: both([28, -14]), arms: both([300, 15]), armsAbs: true })
    },
    db_row: {
        label: 'Dumbbell row', eq: 'dumbbell',
        a: pose({ torso: 108, legs: both([28, -14]), arms: both([0, 0]), armsAbs: true }),
        b: pose({ torso: 108, legs: both([28, -14]), arms: both([300, 15]), armsAbs: true })
    },
    one_arm_row: {
        label: 'One-arm row', eq: 'dumbbell', eqOne: true, props: [{ type: 'bench', x: 112, y: 100, w: 64, h: 7 }],
        a: pose({ foot: [74, GROUND], torso: 100, legs: [[8, 0], [95, 0]], arms: [[0, 0], [8, 0]], armsAbs: true }),
        b: pose({ foot: [74, GROUND], torso: 100, legs: [[8, 0], [95, 0]], arms: [[300, 15], [8, 0]], armsAbs: true })
    },
    curl: {
        label: 'Bicep curl', eq: 'dumbbell',
        a: pose({ arms: both([4, 4]) }),
        b: pose({ arms: both([4, 150]) })
    },
    barbell_curl: {
        label: 'Barbell curl', eq: 'barbell',
        a: pose({ arms: both([4, 4]) }),
        b: pose({ arms: both([4, 150]) })
    },
    triceps_overhead: {
        label: 'Overhead triceps extension', eq: 'dumbbell', eqOne: true,
        a: pose({ arms: both([162, 172]) }),
        b: pose({ arms: both([160, 300]) })
    },
    close_grip_bench: {
        label: 'Close-grip bench press', eq: 'barbell', props: [BENCH],
        a: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: both([180, 180]), armsAbs: true },
        b: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: both([40, 168]), armsAbs: true }
    },
    db_bench: {
        label: 'Dumbbell bench press', eq: 'dumbbell', props: [BENCH],
        a: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: both([180, 180]), armsAbs: true },
        b: { hip: [112, 94], torso: 270, legs: both([80, 0]), arms: both([28, 172]), armsAbs: true }
    },
    calf_raise: {
        label: 'Calf raise', eq: 'dumbbell',
        a: pose({}),
        b: pose({ lift: 8, footAngle: 50 })
    },
    glute_bridge: {
        label: 'Glute bridge', eq: 'dumbbell', eqOne: true, eqAt: 'hip',
        a: { hip: [98, 124], torso: 272, legs: both([118, 8]), arms: both([0, 0]), armsAbs: true, footAngle: 90 },
        b: { hip: [98, 100], torso: 248, legs: both([88, 352]), arms: both([0, 0]), armsAbs: true, footAngle: 90 }
    },
    plank: {
        label: 'Plank', eq: 'none',
        a: { hip: [102, 112], torso: 262, legs: both([97, 97]), arms: both([0, 270]), armsAbs: true, footAngle: 0 },
        b: { hip: [102, 109], torso: 263, legs: both([96, 96]), arms: both([0, 270]), armsAbs: true, footAngle: 0 }
    },
    russian_twist: {
        label: 'Russian twist', eq: 'dumbbell', eqOne: true,
        a: { hip: [92, 126], torso: 222, legs: both([132, 20]), arms: both([110, 110]), armsAbs: true },
        b: { hip: [92, 126], torso: 222, legs: both([132, 20]), arms: both([70, 72]), armsAbs: true }
    },
    walk: {
        label: 'Treadmill walk', eq: 'none', props: [{ type: 'treadmill' }], ground: 124,
        a: pose({ foot: [96, 124], legs: [[22, 0], [338, 352]], arms: [[340, 350], [25, 40]] }),
        b: pose({ foot: [96, 124], legs: [[338, 352], [22, 0]], arms: [[25, 40], [340, 350]] })
    }
};

// Best demo for the app's own lifts and the PureHim plan
const BY_ID = {
    squat: 'squat', bench_press: 'bench_press', deadlift: 'deadlift', overhead_press: 'overhead_press', power_clean: 'power_clean',
    custom_db_incline_press: 'incline_press', custom_db_flyes: 'db_fly', custom_close_grip_bench: 'close_grip_bench',
    custom_overhead_db_triceps_ext: 'triceps_overhead', custom_db_bulgarian_split_squat: 'split_squat',
    custom_db_goblet_squat: 'goblet_squat', custom_standing_db_calf_raise: 'calf_raise', custom_db_reverse_lunge: 'lunge',
    custom_barbell_bent_over_row: 'barbell_row', custom_one_arm_db_row: 'one_arm_row', custom_db_pullover: 'pullover',
    custom_barbell_curl: 'barbell_curl', custom_db_hammer_curl: 'curl', custom_seated_db_shoulder_press: 'seated_press',
    custom_db_lateral_raise: 'lateral_raise', custom_db_rear_delt_fly: 'rear_delt_fly', custom_db_front_raise: 'front_raise',
    custom_plank: 'plank', custom_db_russian_twist: 'russian_twist', custom_db_romanian_deadlift: 'rdl',
    custom_db_step_up: 'step_up', custom_db_glute_bridge: 'glute_bridge', custom_db_flat_bench_press: 'db_bench',
    custom_db_bent_over_row: 'db_row', custom_db_shoulder_press: 'seated_press', custom_db_bicep_curl: 'curl',
    custom_db_triceps_extension: 'triceps_overhead', custom_treadmill_walk: 'walk'
};

// For exercises you create yourself: first keyword that matches the name wins
const BY_NAME = [
    [/goblet/, 'goblet_squat'], [/split squat|bulgarian/, 'split_squat'], [/squat/, 'squat'],
    [/lunge/, 'lunge'], [/step.?up/, 'step_up'],
    [/romanian|rdl|stiff/, 'rdl'], [/deadlift/, 'deadlift'], [/clean/, 'power_clean'],
    [/close.?grip/, 'close_grip_bench'], [/incline/, 'incline_press'], [/fly|flye/, 'db_fly'], [/pullover/, 'pullover'],
    [/(dumbbell|db).*(bench|chest) press|(bench|chest) press.*(dumbbell|db)/, 'db_bench'], [/bench|chest press|push.?up/, 'bench_press'],
    [/seated.*press|shoulder press|arnold/, 'seated_press'], [/overhead press|military|ohp|press/, 'overhead_press'],
    [/lateral|side raise/, 'lateral_raise'], [/front raise/, 'front_raise'], [/rear delt|reverse fly/, 'rear_delt_fly'],
    [/one.?arm.*row/, 'one_arm_row'], [/(dumbbell|db).*row/, 'db_row'], [/row/, 'barbell_row'],
    [/tricep|skull/, 'triceps_overhead'], [/barbell curl|ez.*curl/, 'barbell_curl'], [/curl/, 'curl'],
    [/calf/, 'calf_raise'], [/bridge|hip thrust/, 'glute_bridge'], [/plank/, 'plank'], [/twist/, 'russian_twist'],
    [/treadmill|walk|run|jog/, 'walk']
];

export function findDemoTemplate(ex) {
    if (!ex) return null;
    if (BY_ID[ex.id]) return BY_ID[ex.id];
    const name = String(ex.name || '').toLowerCase();
    const hit = BY_NAME.find(([re]) => re.test(name));
    return hit ? hit[1] : null;
}

export function isDemoMedia(url) {
    return String(url || '').startsWith('demo:');
}

export function demoRef(template) {
    return `demo:${template}`;
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpAngle(a, b, t) {
    let diff = ((b - a) % 360 + 540) % 360 - 180;
    return a + diff * t;
}

function mixPose(a, b, t) {
    const out = { ...a };
    out.torso = lerpAngle(a.torso, b.torso, t);
    out.legs = a.legs.map((l, i) => [lerpAngle(l[0], b.legs[i][0], t), lerpAngle(l[1], b.legs[i][1], t)]);
    out.arms = a.arms.map((l, i) => [lerpAngle(l[0], b.arms[i][0], t), lerpAngle(l[1], b.arms[i][1], t)]);
    out.lift = lerp(a.lift || 0, b.lift || 0, t);
    out.footAngle = lerpAngle(a.footAngle ?? 90, b.footAngle ?? 90, t);
    if (a.hip && b.hip) out.hip = [lerp(a.hip[0], b.hip[0], t), lerp(a.hip[1], b.hip[1], t)];
    if (a.foot && b.foot) out.foot = [lerp(a.foot[0], b.foot[0], t), lerp(a.foot[1], b.foot[1], t)];
    return out;
}

function joints(p) {
    let hip;
    if (p.hip) {
        hip = p.hip;
    } else {
        const [th, sh] = p.legs[0];
        const k = add([0, 0], th, L.thigh);
        const an = add(k, sh, L.shin);
        hip = [p.foot[0] - an[0], p.foot[1] - an[1] - (p.lift || 0)];
    }
    const shoulder = add(hip, p.torso, L.torso);
    const head = add(shoulder, p.torso, L.neck + L.head - 2);
    const off = p.armsAbs ? 0 : p.torso - 180;
    const arms = p.arms.map(([ua, fa]) => {
        const elbow = add(shoulder, ua + off, L.upper);
        return { elbow, hand: add(elbow, fa + off, L.fore) };
    });
    const legs = p.legs.map(([th, sh]) => {
        const knee = add(hip, th, L.thigh);
        const ankle = add(knee, sh, L.shin);
        return { knee, ankle, toe: add(ankle, p.footAngle ?? 90, L.foot) };
    });
    return { hip, shoulder, head, arms, legs };
}

function el(tag, attrs) {
    const n = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, String(v)));
    return n;
}

function drawProps(svg, tpl) {
    const ground = tpl.ground || GROUND;
    (tpl.props || []).forEach(p => {
        if (p.type === 'bench') {
            svg.appendChild(el('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 3, class: 'dm-prop' }));
            svg.appendChild(el('rect', { x: p.x + 8, y: p.y + p.h, width: 5, height: ground - p.y - p.h, class: 'dm-prop-leg' }));
            svg.appendChild(el('rect', { x: p.x + p.w - 13, y: p.y + p.h, width: 5, height: ground - p.y - p.h, class: 'dm-prop-leg' }));
        } else if (p.type === 'box') {
            svg.appendChild(el('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 3, class: 'dm-prop' }));
        } else if (p.type === 'incline') {
            svg.appendChild(el('path', { d: `M ${p.x + 44} ${p.y} L ${p.x - 4} ${p.y - 36}`, class: 'dm-incline' }));
            svg.appendChild(el('rect', { x: p.x + 36, y: p.y - 2, width: 42, height: 7, rx: 3, class: 'dm-prop' }));
            svg.appendChild(el('rect', { x: p.x + 40, y: p.y + 5, width: 5, height: ground - p.y - 5, class: 'dm-prop-leg' }));
            svg.appendChild(el('rect', { x: p.x + 70, y: p.y + 5, width: 5, height: ground - p.y - 5, class: 'dm-prop-leg' }));
        } else if (p.type === 'treadmill') {
            svg.appendChild(el('rect', { x: 40, y: ground, width: 124, height: 8, rx: 4, class: 'dm-prop' }));
            svg.appendChild(el('path', { d: `M 160 ${ground} L 168 ${ground - 62} L 180 ${ground - 66}`, class: 'dm-incline' }));
        }
    });
    svg.appendChild(el('line', { x1: 8, y1: ground + (tpl.props || []).some(p => p.type === 'treadmill') * 8, x2: 192, y2: ground + (tpl.props || []).some(p => p.type === 'treadmill') * 8, class: 'dm-ground' }));
}

function build(svg, tpl) {
    const g = el('g', {});
    const parts = {
        far: { arm: el('polyline', { class: 'dm-limb dm-far' }), leg: el('polyline', { class: 'dm-limb dm-far' }) },
        near: { arm: el('polyline', { class: 'dm-limb' }), leg: el('polyline', { class: 'dm-limb' }) },
        torso: el('line', { class: 'dm-limb dm-torso' }),
        head: el('circle', { r: L.head, class: 'dm-head' }),
        eq: []
    };
    g.append(parts.far.leg, parts.far.arm, parts.torso, parts.head, parts.near.leg);
    const hands = tpl.eqOne ? 1 : 2;
    for (let i = 0; i < hands; i++) {
        let node;
        if (tpl.eq === 'barbell') node = el('circle', { r: 12, class: 'dm-plate' });
        else if (tpl.eq === 'dumbbell') node = el('rect', { width: 16, height: 8, rx: 3, class: 'dm-bell' });
        if (node) { parts.eq.push(node); }
    }
    // the far hand's weight sits behind the body, the near one in front
    if (parts.eq[1]) g.insertBefore(parts.eq[1], parts.torso);
    g.append(parts.near.arm);
    if (parts.eq[0]) g.append(parts.eq[0]);
    svg.appendChild(g);
    return parts;
}

function place(parts, tpl, p) {
    const j = joints(p);
    const pts = (arr) => arr.map(q => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
    parts.torso.setAttribute('x1', j.hip[0].toFixed(1)); parts.torso.setAttribute('y1', j.hip[1].toFixed(1));
    parts.torso.setAttribute('x2', j.shoulder[0].toFixed(1)); parts.torso.setAttribute('y2', j.shoulder[1].toFixed(1));
    parts.head.setAttribute('cx', j.head[0].toFixed(1)); parts.head.setAttribute('cy', j.head[1].toFixed(1));
    parts.near.arm.setAttribute('points', pts([j.shoulder, j.arms[0].elbow, j.arms[0].hand]));
    parts.far.arm.setAttribute('points', pts([j.shoulder, j.arms[1].elbow, j.arms[1].hand]));
    parts.near.leg.setAttribute('points', pts([j.hip, j.legs[0].knee, j.legs[0].ankle, j.legs[0].toe]));
    parts.far.leg.setAttribute('points', pts([j.hip, j.legs[1].knee, j.legs[1].ankle, j.legs[1].toe]));
    parts.eq.forEach((node, i) => {
        const at = tpl.eqAt === 'hip' ? [j.hip[0], j.hip[1] - 8]
            : tpl.eqAt === 'shoulder' ? add(j.shoulder, p.torso + 90, 4)
            : j.arms[i].hand;
        if (node.tagName === 'circle') {
            node.setAttribute('cx', at[0].toFixed(1)); node.setAttribute('cy', at[1].toFixed(1));
        } else {
            node.setAttribute('x', (at[0] - 8).toFixed(1)); node.setAttribute('y', (at[1] - 4).toFixed(1));
        }
    });
}

/**
 * An animated <svg> for a demo template. It stops animating once it is removed from the page.
 * still: true draws only the start pose (for small thumbnails).
 */
export function createDemoSvg(template, { className = '', still = false, label = '' } = {}) {
    const tpl = DEMO_TEMPLATES[template];
    if (!tpl) return null;
    const svg = el('svg', { viewBox: '0 -22 200 172', role: 'img', class: `demo-svg ${className}`.trim() });
    svg.setAttribute('aria-label', label || `${tpl.label} demo`);
    drawProps(svg, tpl);
    const parts = build(svg, tpl);
    place(parts, tpl, still === 'b' ? tpl.b : tpl.a);
    if (still || typeof requestAnimationFrame !== 'function') return svg;

    const period = 2600;
    const start = performance.now();
    let seen = false;
    const startedAt = Date.now();
    const tick = (now) => {
        if (svg.isConnected) seen = true;
        else if (seen || Date.now() - startedAt > 10000) return;
        // ease in and out, with a short hold at each end
        const phase = ((now - start) % period) / period;
        const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
        const held = Math.min(1, Math.max(0, (tri - 0.1) / 0.8));
        const t = 0.5 - Math.cos(held * Math.PI) / 2;
        place(parts, tpl, mixPose(tpl.a, tpl.b, t));
        requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return svg;
}
