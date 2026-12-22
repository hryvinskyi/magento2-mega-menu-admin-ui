/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    at, bool, filledText, items, nullable, parsePageDocument, record, text, wholeNumber, type Fields,
} from '@hryvinskyi/admin-ui';
import { fieldChange, printedTree, treeChange } from '../../shared/adapters/changes.ts';
import { partKind } from '../../shared/adapters/described-kinds.ts';
import { askedPublish, parseHeaderTakeover } from '../../shared/adapters/publication.ts';
import { ruleVocabulary } from '../../shared/adapters/rule-vocabulary.ts';
import { knownThing, menuVersion, pendingTime, wordedMoment } from '../../shared/adapters/version.ts';
import { linkedIn } from '../../shared/domain/linked-things.ts';
import type { Version } from '../domain/timeline.ts';

function timelineVersion(value: unknown, path: string): Version {
    const row = record(value, path);
    return {
        ...menuVersion(row, path),
        number: nullable(row['number'], at(path, 'number'), wholeNumber),
        savedAt: wordedMoment(row['savedAt'], at(path, 'savedAt')),
        savedBy: text(row['savedBy'], at(path, 'savedBy')),
        liveFrom: nullable(row['liveFrom'], at(path, 'liveFrom'), wordedMoment),
        restoredFrom: nullable(row['restoredFrom'], at(path, 'restoredFrom'), wholeNumber),
        comparedWith: nullable(row['comparedWith'], at(path, 'comparedWith'), wholeNumber),
    };
}

function menu(value: unknown, path: string) {
    const fields = record(value, path);
    return { id: wholeNumber(fields['id'], at(path, 'id')), name: text(fields['name'], at(path, 'name')) };
}

function byVersion<T>(value: unknown, path: string, read: (fields: Fields, path: string) => T) {
    const groups = new Map<number, T[]>();
    for (const { id, item } of items(value, path, (raw, location) => {
        const row = record(raw, location);
        return { id: wholeNumber(row['version'], at(location, 'version')), item: read(row, location) };
    })) {
        const group = groups.get(id);
        if (group) group.push(item);
        else groups.set(id, [item]);
    }
    return groups;
}

export function readVersions(value: unknown, path: string) {
    const data = record(value, path);
    const may = record(data['may'], at(path, 'may'));
    const storeId = wholeNumber(data['storeId'], at(path, 'storeId'));
    const trees = byVersion(data['trees'], at(path, 'trees'), (row, p) => printedTree(row['tree'], at(p, 'tree')));
    const linked = linkedIn(items(data['linked'], at(path, 'linked'), knownThing), [storeId]);
    const draft = record(data['draft'], at(path, 'draft'));
    const placement = record(data['placement'], at(path, 'placement'));
    const changes = byVersion(data['changes'], at(path, 'changes'), treeChange);
    const design = byVersion(data['designChanges'], at(path, 'designChanges'), fieldChange);
    const sides = new Map([...trees].flatMap(([id, [tree]]) =>
        tree ? [[id, { tree, linked }] as const] : []));
    return {
        menu: menu(data['menu'], at(path, 'menu')),
        menus: items(data['menus'], at(path, 'menus'), menu),
        now: wordedMoment(data['now'], at(path, 'now')),
        today: filledText(data['today'], at(path, 'today')),
        zone: filledText(data['zone'], at(path, 'zone')),
        selectedStore: data['selectedStore'] === storeId ? storeId : null,
        storeCode: text(data['storeCode'], at(path, 'storeCode')),
        parts: items(data['partKinds'], at(path, 'partKinds'), partKind),
        vocabulary: ruleVocabulary(data['vocabulary'], at(path, 'vocabulary')),
        kept: wholeNumber(data['kept'], at(path, 'kept')),
        liveVersion: nullable(data['liveVersion'], at(path, 'liveVersion'), wholeNumber),
        placementChanged: bool(data['placementChanged'], at(path, 'placementChanged')),
        placement: {
            place: text(placement['place'], at(path, 'placement.place')),
            storeIds: items(placement['storeIds'], at(path, 'placement.storeIds'), wholeNumber),
        },
        /** The draft every restore and publish names, listed among the versions or not. */
        draft: {
            version: wholeNumber(draft['version'], at(path, 'draft.version')),
            revision: wholeNumber(draft['revision'], at(path, 'draft.revision')),
        },
        headers: items(data['headers'], at(path, 'headers'), parseHeaderTakeover),
        asked: nullable(data['asked'], at(path, 'asked'), askedPublish),
        topCategories: nullable(data['topCategories'], at(path, 'topCategories'), wholeNumber),
        pending: pendingTime(data['pending'], at(path, 'pending')),
        versions: items(data['versions'], at(path, 'versions'), timelineVersion),
        may: { change: bool(may['change'], at(path, 'may.change')), publish: bool(may['publish'], at(path, 'may.publish')) },
        sides,
        changes: (id: number) => ({ tree: changes.get(id) ?? [], design: design.get(id) ?? [] }),
    };
}
export type Facts = ReturnType<typeof readVersions>;
export const versionsDocument = (page: unknown) => parsePageDocument(page, {
    urls: ['read', 'review', 'day', 'compare', 'scheduleCampaign', 'publish', 'publishCancel', 'endNow', 'restoreDraft',
        'runAgain', 'unschedule', 'deleteCampaign'] as const,
    permissions: [],
    data: readVersions,
});
export type VersionsDocument = ReturnType<typeof versionsDocument>;
