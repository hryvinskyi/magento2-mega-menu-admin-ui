/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { at, bool, nullable, record, text, wholeNumber } from '@hryvinskyi/admin-ui';
import type { AskedPublish, HeaderTakeover, NamedMenu } from '../domain/publication.ts';
import { wordedMoment } from './version.ts';

/** The menu that holds a header now. */
export const namedMenu = (value: unknown, path: string): NamedMenu => {
    const fields = record(value, path);

    return { id: wholeNumber(fields['id'], at(path, 'id')), name: text(fields['name'], at(path, 'name')) };
};

/** A store view whose header a publish takes, as a document and an accepted save name it. */
export const parseHeaderTakeover = (value: unknown, path: string): HeaderTakeover => {
    const fields = record(value, path);

    return {
        storeId: wholeNumber(fields['storeId'], at(path, 'storeId')),
        heldBy: nullable(fields['heldBy'], at(path, 'heldBy'), namedMenu),
    };
};

/** A standing request to publish the draft. */
export const askedPublish = (value: unknown, path: string): AskedPublish => {
    const fields = record(value, path);

    return {
        by: text(fields['by'], at(path, 'by')),
        on: wordedMoment(fields['on'], at(path, 'on')),
        mine: bool(fields['mine'], at(path, 'mine')),
    };
};
