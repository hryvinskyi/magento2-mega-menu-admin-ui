/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { LeftOut } from '../document.ts';
import { numberWord, opening, sentences, some, type Words } from './words.ts';

/** Until when a link is left out, by what happened to the thing it leads to. */
const LEFT = { off: 'left', absent: 'there', gone: 'removed' } as const;

function titleOf({ state, kind, name, at, ago, views }: LeftOut, { t, list }: Words) {
    const titles = {
        gone: () => t('overview.off.gone.' + kind),
        absent: () => t('overview.off.absent', name, list(views)),
        off: () => {
            if (!at || ago === null) return t('overview.off.unknown', name);
            const [key, ...when] = ago === 0 ? ['today', at.time] : ago === 1 ? ['yesterday', at.time] : ['on', at.day, at.time];
            return t('overview.off.' + key, name, ...when);
        },
    };
    return titles[state]();
}

function placesLine(places: LeftOut['places'], words: Words) {
    const { t, tn, list } = words;
    const said = places.map(({ item, under }) => {
        if (!item) return t('overview.off.bar');
        return under ? t('overview.off.under', item, under) : t('overview.off.in', item);
    });
    const shown = some(said, { ...words, tn: (_key, count) => tn('overview.off.places', count) });
    const last = shown.at(-1);
    // A place with a comma of its own needs one before the last "and" too.
    const commas = shown.length > 2 || places.some(place => place.under);
    if (last === undefined || shown.length === 1 || !commas) return list(shown);
    return t('overview.off.and', shown.slice(0, -1).join(', '), last);
}

/** A link the menu leaves out because what it leads to was switched off: what and when, which links, what to do. */
export function leftOutRow(thing: LeftOut, words: Words) {
    const { t, tn } = words;
    const count = thing.places.length;
    const spelled = opening(numberWord(count, words));
    return {
        title: titleOf(thing, words),
        detail: sentences(
            tn('overview.off.' + (thing.kept ? 'kept' : LEFT[thing.state]), count, placesLine(thing.places, words), spelled),
            t(thing.kept ? 'overview.off.lost' : 'overview.off.safe'),
            tn('overview.off.advice.' + thing.kind, count),
        ),
    };
}
