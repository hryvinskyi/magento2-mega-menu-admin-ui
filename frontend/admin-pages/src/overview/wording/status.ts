/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Facts } from '../document.ts';
import { opening, type Words } from './words.ts';

type Step = Facts['course'][number];

function nextLine(step: Step, during: boolean, { t, tn }: Words) {
    const { name, days, at: { day, time } } = step;
    if (step.returns) return t('overview.step.back', day, time);
    if (step.kind === 'regular') {
        return days ? tn('overview.step.version', days, day, time) : t('overview.step.versionToday', time);
    }
    if (during) return t('overview.step.takes', name, day, time);
    return days ? tn('overview.step.in', days, name, day, time) : t('overview.step.today', name, time);
}

function laterLine(steps: readonly Step[], { t }: Words) {
    const [only] = steps;
    if (steps.length === 1 && only?.returns) return t('overview.step.back', only.at.day, only.at.time);
    const said = steps.map(({ kind, name, at, returns }) => {
        if (kind === 'campaign') return t('overview.step.from', name, at.day);
        return t(returns ? 'overview.step.until' : 'overview.step.newer', at.day);
    });
    const line = t('overview.step.sentence', said.reduce((before, one) => t('overview.step.chain', before, one)));
    return only?.kind === 'campaign' ? line : opening(line);
}

/** What the status card says: what is live, of which menu and since when, and what takes over from it. */
export function statusOf(menu: NonNullable<Facts['menu']>, live: Facts['live'], course: Facts['course'], words: Words) {
    const { t } = words;
    const during = live?.kind === 'campaign';
    const [next, ...later] = course;
    const labels = during ? ['overview.then', 'overview.after'] as const : ['overview.next', 'overview.then'] as const;
    const lines = [{ label: t(labels[0]), text: next ? nextLine(next, during, words) : t('overview.nothing') }];
    if (later.length) lines.push({ label: t(labels[1]), text: laterLine(later, words) });
    if (!live) {
        return { tone: 'idle' as const, word: t('overview.status.unpublished'),
            note: t('overview.status.draft', menu.name), lines };
    }
    const since = live.since;
    const version = live.number !== null && since ? t('overview.status.version', menu.name, live.number, since.day) : menu.name;
    if (!menu.placed) return { tone: 'idle' as const, word: t('overview.status.nowhere'), note: version, lines };
    return during ? {
        tone: 'ok' as const, word: t('overview.status.campaign', live.name),
        note: since ? t('overview.status.since', menu.name, since.day, since.time) : menu.name, lines,
    } : { tone: 'ok' as const, word: t('overview.status.regular'), note: version, lines };
}
