/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { at, filledText, nullable, oneOf, record, text, wholeNumber } from '@hryvinskyi/admin-ui';
import type { KnownThing } from '../domain/linked-things.ts';
import { VERSION_KINDS, type MenuVersion, type WordedMoment } from '../domain/menu-versions.ts';

const referenceMember = (value: unknown, path: string): string | number =>
    (typeof value === 'number' ? wholeNumber(value, path) : text(value, path));

/** A thing the draft links to, with the reference that links to it and the store view that names it. */
export const knownThing = (value: unknown, path: string): KnownThing => {
    const fields = record(value, path);
    const reference = record(fields['reference'], at(path, 'reference'));

    return {
        storeId: wholeNumber(fields['storeId'], at(path, 'storeId')),
        reference: Object.fromEntries(Object.entries(reference).map(
            ([member, held]) => [member, referenceMember(held, at(at(path, 'reference'), member))]
        )),
        name: text(fields['name'], at(path, 'name')),
        address: nullable(fields['address'], at(path, 'address'), text),
        products: nullable(fields['products'], at(path, 'products'), wholeNumber),
    };
};

export const wordedMoment = (value: unknown, path: string): WordedMoment => {
    const fields = record(value, path);

    return {
        at: filledText(fields['at'], at(path, 'at')),
        date: text(fields['date'], at(path, 'date')),
        day: text(fields['day'], at(path, 'day')),
        time: text(fields['time'], at(path, 'time')),
    };
};

export const menuVersion = (value: unknown, path: string): MenuVersion => {
    const fields = record(value, path);

    return {
        id: wholeNumber(fields['id'], at(path, 'id')),
        kind: oneOf(VERSION_KINDS, fields['kind'], at(path, 'kind')),
        name: text(fields['name'], at(path, 'name')),
        note: text(fields['note'], at(path, 'note')),
        startsAt: nullable(fields['startsAt'], at(path, 'startsAt'), wordedMoment),
        endsAt: nullable(fields['endsAt'], at(path, 'endsAt'), wordedMoment),
        revision: wholeNumber(fields['revision'], at(path, 'revision')),
    };
};

export function pendingTime(value: unknown, path: string): WordedMoment | null {
    if (value === null) return null;
    return wordedMoment(record(value, path)['liveFrom'], at(path, 'liveFrom'));
}
