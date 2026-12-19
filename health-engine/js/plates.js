/**
 * Barbell plate calculator: which plates go on each side for a target weight,
 * using Harj's plates and colours, and a drawing of the loaded bar.
 */

export const BAR_WEIGHT = 20;

// size: full = standard plate, two-thirds = 2.5 kg, third = micro plates
export const PLATES = [
    { kg: 25, color: '#d62828', label: 'Red', size: 'full', width: 22 },
    { kg: 20, color: '#1f5fbf', label: 'Blue', size: 'full', width: 20 },
    { kg: 15, color: '#e3b11a', label: 'Gold', size: 'full', width: 17 },
    { kg: 10, color: '#2e9a4a', label: 'Green', size: 'full', width: 14 },
    { kg: 5, color: '#8a8f96', label: 'Grey', size: 'full', width: 11 },
    { kg: 2.5, color: '#1d1d1f', label: 'Black', size: 'two-thirds', width: 10 },
    { kg: 2, color: '#3d7be0', label: 'Blue micro', size: 'third', width: 9 },
    { kg: 1, color: '#3fae5a', label: 'Green micro', size: 'third', width: 8 },
    { kg: 0.75, color: '#c3c8ce', label: 'Silver micro', size: 'third', width: 6 },
    { kg: 0.5, color: '#f4f4f4', label: 'White micro', size: 'third', width: 6 },
    { kg: 0.25, color: '#c3c8ce', label: 'Silver micro', size: 'third', width: 5 }
];

function round2(n) {
    return Math.round(n * 100) / 100;
}

/**
 * Heaviest-first loading for one side. Returns the plates per side, the total
 * that loading makes, and whether it hits the target exactly.
 */
export function computeLoading(target, bar = BAR_WEIGHT) {
    const t = Math.max(0, Number(target) || 0);
    if (t <= bar) {
        return { perSide: [], total: bar, exact: Math.abs(t - bar) < 0.001, belowBar: t < bar - 0.001 };
    }
    let remaining = round2((t - bar) / 2);
    const perSide = [];
    for (const plate of PLATES) {
        while (remaining + 1e-9 >= plate.kg) {
            perSide.push(plate);
            remaining = round2(remaining - plate.kg);
        }
    }
    const sideKg = perSide.reduce((n, p) => n + p.kg, 0);
    const total = round2(bar + sideKg * 2);
    return { perSide, total, exact: Math.abs(total - t) < 0.001, belowBar: false };
}

// "25 + 10 + 2.5" style summary for one side
export function describeSide(perSide) {
    if (!perSide.length) return 'Empty bar';
    const counts = [];
    perSide.forEach(p => {
        const last = counts[counts.length - 1];
        if (last && last.plate.kg === p.kg && last.plate.color === p.color) last.n++;
        else counts.push({ plate: p, n: 1 });
    });
    return counts.map(c => (c.n > 1 ? `${c.n}×${c.plate.kg}` : `${c.plate.kg}`)).join(' + ');
}

/** Drawing of the whole bar: plates mirrored on both sides of the centre */
export function renderBarbell(perSide) {
    const wrap = document.createElement('div');
    wrap.className = 'pc-bar';
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', perSide.length ? `Each side: ${describeSide(perSide)} kg` : 'Empty bar');

    const side = (mirror) => {
        const el = document.createElement('div');
        el.className = `pc-side ${mirror ? 'pc-left' : 'pc-right'}`;
        const sleeve = document.createElement('div');
        sleeve.className = 'pc-sleeve';
        el.appendChild(sleeve);
        const plates = mirror ? [...perSide].reverse() : perSide;
        plates.forEach(p => {
            const plate = document.createElement('div');
            plate.className = `pc-plate pc-${p.size}`;
            plate.style.background = p.color;
            plate.style.width = `${p.width}px`;
            if (p.color === '#f4f4f4' || p.color === '#c3c8ce') plate.classList.add('pc-light');
            plate.title = `${p.kg} kg ${p.label}`;
            sleeve.appendChild(plate);
        });
        return el;
    };

    const centre = document.createElement('div');
    centre.className = 'pc-shaft';
    wrap.append(side(true), centre, side(false));
    return wrap;
}
