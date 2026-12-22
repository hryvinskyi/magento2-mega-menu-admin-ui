/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { contrastRatio, readable } from '../contrast.ts';
import { hexColour } from '../hex.ts';
import type { MenuDesign } from '../menu-design.ts';
import { designOf, valueAt } from '../own-design.ts';
import type { ThemeFamily } from '../theme-family.ts';
import type { Part } from '../tree.ts';

const automaticContrast = (surface: string, ink: string) =>
    Math.max(contrastRatio(ink, surface), contrastRatio('#ffffff', surface));

export function colourChecks(parts: readonly Part[], design: MenuDesign, families: readonly ThemeFamily[]) {
    const own = new Map<string, number>();
    const accents = new Map<string, number>();
    const count = new Set<string>();
    const remember = (map: Map<string, number>, id: string, ratio: number) =>
        map.set(id, Math.min(map.get(id) ?? Infinity, ratio));

    for (const { colours } of families) {
        const visit = (part: Part, behind: string, top: boolean) => {
            const style = designOf(part.values);
            const colour = (key: string) => hexColour(String(valueAt(style, key) ?? ''));
            const background = colour('bg') ?? behind;
            const title = colour('c');
            const highlighted = part.values['hl'] && !title;
            const accent = hexColour(design.hl) ?? colours.accent;
            const hover = colour('bgh');
            if (highlighted) {
                remember(accents, part.id, contrastRatio(accent, background));
            }
            if (hover && !colour('ch')) {
                if (highlighted) {
                    remember(accents, part.id, contrastRatio(accent, hover));
                } else {
                    count.add(part.id + (title ? '/c' : '/bgh'));
                    remember(own, part.id, title ? contrastRatio(title, hover) : automaticContrast(hover, colours.ink));
                }
            }
            for (const key of ['c', 'ch', 'h.c', 'l.c', 'l.ch']) {
                const ink = colour(key);
                if (ink) {
                    count.add(part.id + '/' + key);
                    const surface = key === 'ch' ? hover ?? background : background;
                    remember(own, part.id, contrastRatio(ink, surface));
                }
            }
            const inner = top ? colour('panel.bg') ?? colours.panel : background;
            part.children.forEach(child => visit(child, inner, false));
        };
        parts.forEach(part => visit(part, colours.bar, true));
    }
    const lowest = [...accents].sort((a, b) => a[1] - b[1])[0];
    const findings: { code: 'accent' | 'own'; partId: string | null; tone: 'ok' | 'error';
        facts: { ratio: number; count?: number } }[] = [];
    if (lowest) {
        findings.push({ code: 'accent', partId: lowest[0], tone: readable(lowest[1]) ? 'ok' : 'error',
            facts: { ratio: lowest[1] } });
    }
    const bad = [...own].filter(([, r]) => !readable(r));
    for (const [partId, ratio] of bad) {
        findings.push({ code: 'own', partId, tone: 'error', facts: { ratio } });
    }
    if (count.size && !bad.length) {
        findings.push({ code: 'own', partId: null, tone: 'ok', facts: { ratio: Math.min(...own.values()),
            count: count.size } });
    }
    return findings;
}
