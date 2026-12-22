/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Run } from '../domain/live-runs.ts';
import type { Version } from '../domain/report.ts';
import type { Words } from './words.ts';

/** A campaign by its name, anything else as the regular menu; null for a version that is no longer kept. */
export function liveName({ campaign, name, number }: Version, { t }: Pick<Words, 't'>) {
    if (campaign) return name;
    return number === null ? null : t('clicks.regular');
}

function fullName(version: Version, words: Words) {
    const name = liveName(version, words);
    return name === null || version.number === null ? name
        : words.t('clicks.live.version', name, words.n(version.number));
}

export function runTitle({ version, from, to }: Run, words: Words) {
    const { t, day } = words;
    const name = fullName(version, words);
    if (from === to) return name === null ? day(from) : t('clicks.live.day', name, day(from));
    return name === null ? t('clicks.period', day(from), day(to)) : t('clicks.live.run', name, day(from), day(to));
}

/** All of the strip in one sentence, for whoever does not see it. */
export function liveLine(runs: readonly Run[], words: Words) {
    const { t, n, day, list } = words;
    return t('clicks.live.aria', list(runs.map(({ version, from, to }) => {
        const named = liveName(version, words) ?? t('clicks.live.forgotten');
        const name = version.number === null ? named : t('clicks.live.numbered', named, n(version.number));
        return from === to ? t('clicks.live.on', name, day(from)) : t('clicks.live.from', name, day(from), day(to));
    })));
}

/** The kinds of version known, in the order they were live, the campaigns with the names of all there were. */
export function liveKey(runs: readonly Run[], words: Pick<Words, 't' | 'list'>) {
    const { t, list } = words;
    const known = runs.filter(({ version }) => liveName(version, words) !== null);
    const names = new Set(known.filter(({ version }) => version.campaign).map(({ version }) => version.name));
    return [...new Set(known.map(({ version }) => version.campaign))].map(campaign => ({
        campaign, text: campaign ? t('clicks.live.campaign', list([...names])) : t('clicks.live.regular'),
    }));
}
