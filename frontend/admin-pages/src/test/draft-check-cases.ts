/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The cases in which a draft needs a look (`Test/_contract/admin-pages/draft-checks.json`): one description for the
 * checks the editor runs on screen and for those the server runs over a saved draft.
 */
import { readFileSync } from 'node:fs';
import { at, bool, filledText, items, record, text } from '@hryvinskyi/admin-ui';
import type { FamilyColours } from '../editor/domain/theme-family.ts';

const CASES = new URL('../../../../Test/_contract/admin-pages/draft-checks.json', import.meta.url);

export interface ColourCase {
    readonly rule: string;
    readonly families: readonly FamilyColours[];
    /** The accent the menu chooses; empty when it chooses none. */
    readonly accent: string;
    /** The parts as they are stored. */
    readonly parts: readonly unknown[];
    /** The code and the part of each finding that needs a look. */
    readonly findings: readonly (readonly string[])[];
}

export interface RuleCase {
    readonly rule: string;
    /** The display rule as it is stored. */
    readonly cond: unknown;
    /** Whether each customer group is shown the part, for each stretch of days. */
    readonly shown: readonly (readonly boolean[])[];
    readonly never: boolean;
}

function colours(value: unknown, path: string): FamilyColours {
    const fields = record(value, path);
    const colour = (name: string): string => filledText(fields[name], at(path, name));
    return { ink: colour('ink'), bar: colour('bar'), panel: colour('panel'), soft: colour('soft'), accent: colour('accent') };
}

const anything = (value: unknown): unknown => value;

export function draftCheckCases(): { readonly colours: readonly ColourCase[]; readonly rules: readonly RuleCase[] } {
    const fields = record(JSON.parse(readFileSync(CASES, 'utf8')), '$');
    return {
        colours: items(fields['colours'], '$.colours', (value, path) => {
            const one = record(value, path);
            return {
                rule: filledText(one['rule'], at(path, 'rule')),
                families: items(one['families'], at(path, 'families'), colours),
                accent: text(one['accent'], at(path, 'accent')),
                parts: items(one['parts'], at(path, 'parts'), anything),
                findings: items(one['findings'], at(path, 'findings'), (pair, here) => items(pair, here, filledText)),
            };
        }),
        rules: items(fields['rules'], '$.rules', (value, path) => {
            const one = record(value, path);
            return {
                rule: filledText(one['rule'], at(path, 'rule')),
                cond: one['cond'],
                shown: items(one['shown'], at(path, 'shown'), (group, here) => items(group, here, bool)),
                never: bool(one['never'], at(path, 'never')),
            };
        }),
    };
}
