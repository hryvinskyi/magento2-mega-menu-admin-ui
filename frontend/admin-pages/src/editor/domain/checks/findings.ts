/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { barWidths, type BarInput, type BarWidth } from './bar.ts';
import { colourChecks } from './colours.ts';
import { ruleChecks, type Reading } from './rules.ts';
import type { BarType } from '../theme-family.ts';
import type { WordedMoment } from '../../../shared/domain/menu-versions.ts';

export type Tone = 'error' | 'warn' | 'ok';
export type ServerCode = 'outside_address' | 'switched_off' | 'without_products' | 'picture_without_alt' | 'untranslated_titles'
    | 'picture_weight' | 'keyboard_openers' | 'other';
export interface Finding {
    readonly code: ServerCode | 'bar' | 'rules' | 'never' | 'accent' | 'own';
    readonly tone: Tone;
    readonly partId: string | null;
    readonly storeId?: number | null;
    readonly facts: {
        readonly outcome?: string;
        readonly status?: number | null;
        readonly checkedAt?: WordedMoment;
        readonly url?: string;
        readonly kind?: string;
        readonly titles?: number;
        readonly place?: string;
        readonly pictures?: number;
        readonly links?: number;
        readonly kb?: number;
        /** What the figures of the pictures are of: a panel as it opens, a tab as it opens, or every page. */
        readonly per?: 'panel' | 'tab' | 'page';
        readonly items?: number;
        readonly widths?: readonly BarWidth[];
        readonly worst?: BarWidth;
        readonly missingFont?: boolean;
        readonly count?: number;
        readonly variants?: number;
        readonly paged?: boolean;
        readonly ratio?: number;
    };
}
export interface BrowserInput extends BarInput {
    readonly readings: readonly Reading[];
    readonly today: string;
    readonly missing: ReadonlySet<BarType>;
}

function bar(input: BrowserInput): Finding[] {
    const widths = barWidths(input);
    const excess = (row: BarWidth) => row.width - row.room;
    const worst = widths.slice().sort((a, b) => excess(b) - excess(a))[0];
    return worst ? [{
        code: 'bar', tone: worst.wraps ? 'warn' : 'ok', partId: null, storeId: worst.storeId,
        facts: { worst, widths, missingFont: input.missing.size > 0 },
    }] : [];
}

const browserChecks: readonly ((input: BrowserInput) => readonly Finding[])[] = [
    bar,
    input => ruleChecks(input.readings, input.today),
    input => colourChecks(input.parts, input.design, input.families),
];

const severity = { error: 0, warn: 1, ok: 2 };
const order: Record<Finding['code'], number> = {
    outside_address: 0, switched_off: 0, without_products: 0, bar: 1, picture_without_alt: 2, untranslated_titles: 3,
    picture_weight: 4, never: 5, rules: 6, accent: 7, own: 8, keyboard_openers: 9, other: 10,
};

export function mergedFindings(server: readonly Finding[], input: BrowserInput): Finding[] {
    const links = server.filter(f => order[f.code] === 0);
    const broken = links.some(f => f.tone !== 'ok');
    const findings = server.filter(f => {
        if (f.tone !== 'ok') {
            return true;
        }
        if (order[f.code] === 0) {
            return !broken && f === links[0];
        }
        return f.code === 'keyboard_openers' || (f.code === 'picture_weight' && !!f.facts.pictures) || f.code === 'other';
    });
    return findings.concat(browserChecks.flatMap(check => check(input)))
        .sort((a, b) => severity[a.tone] - severity[b.tone] || order[a.code] - order[b.code]);
}
