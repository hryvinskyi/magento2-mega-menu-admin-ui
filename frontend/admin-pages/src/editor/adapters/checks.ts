/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    at, ContractError, filledText, items, nullable, oneOf, READ_DEADLINE_MS, record, text, wholeNumber,
    type Fields, type JsonClient,
} from '@hryvinskyi/admin-ui';
import { wordedMoment } from '../../shared/adapters/version.ts';
import type { CheckReader, ServerReport } from '../application/checks.ts';
import type { StoreBar } from '../domain/checks/bar.ts';
import type { Finding, ServerCode } from '../domain/checks/findings.ts';
import type { EditorEndpointName } from './editor-document.ts';

type Facts = (fields: Fields, path: string) => Finding['facts'];
const factsFor: Record<ServerCode, Facts> = {
    outside_address: (f, path) => {
        const outcome = oneOf(
            ['off', 'unchecked', 'unfinished', 'dead', 'refused', 'unreachable'], f['outcome'], at(path, 'outcome')
        );
        const url = filledText(f['url'], at(path, 'url'));
        if (outcome === 'off' || outcome === 'unchecked' || outcome === 'unfinished') {
            return { outcome, url };
        }
        const checkedAt = wordedMoment(f['checkedAt'], at(path, 'checkedAt'));
        return { outcome, url, checkedAt, status: nullable(f['status'], at(path, 'status'), wholeNumber) };
    },
    switched_off: (f, path) => ({
        kind: filledText(f['kind'], at(path, 'kind')), place: text(f['place'], at(path, 'place')),
    }),
    without_products: () => ({}),
    picture_without_alt: () => ({}),
    untranslated_titles: (f, path) => ({ titles: wholeNumber(f['titles'], at(path, 'titles')) }),
    picture_weight: (f, path) => {
        const kb = wholeNumber(f['kb'], at(path, 'kb'));
        const pictures = wholeNumber(f['pictures'], at(path, 'pictures'));
        if (pictures === 0) {
            return { kb, pictures };
        }
        const weight = { kb, pictures, per: oneOf(['panel', 'tab', 'page'], f['per'], at(path, 'per')) };
        if (f['links'] === undefined) {
            return weight;
        }
        const links = wholeNumber(f['links'], at(path, 'links'));
        if (links < 0) {
            throw new ContractError(at(path, 'links'), 'a nonnegative link count');
        }
        return { ...weight, links };
    },
    keyboard_openers: (f, path) => ({ items: wholeNumber(f['items'], at(path, 'items')) }),
    other: () => ({}),
};
const known = (code: string): code is ServerCode => Object.hasOwn(factsFor, code);

function finding(value: unknown, path: string): ServerReport['findings'][number] {
    const f = record(value, path);
    const name = filledText(f['code'], at(path, 'code'));
    const code = known(name) ? name : 'other';
    const tone = oneOf(['error', 'warn', 'ok'], f['tone'], at(path, 'tone'));
    const partId = nullable(f['partId'], at(path, 'partId'), filledText);
    const storeId = nullable(f['storeId'], at(path, 'storeId'), wholeNumber);
    const fields = record(f['facts'], at(path, 'facts'));
    if (tone !== 'ok' && code !== 'other' && code !== 'untranslated_titles' && !partId) {
        throw new ContractError(at(path, 'partId'), 'an affected part');
    }
    if (tone !== 'ok' && code === 'untranslated_titles' && storeId === null) {
        throw new ContractError(at(path, 'storeId'), 'a store view');
    }
    const hasFacts = code === 'keyboard_openers' ? tone === 'ok' : tone !== 'ok' || code === 'picture_weight';
    return { code, tone, partId, storeId, facts: hasFacts ? factsFor[code](fields, at(path, 'facts')) : {} };
}

function bar(value: unknown, path: string): StoreBar {
    const fields = record(value, path);
    return {
        storeId: wholeNumber(fields['storeId'], at(path, 'storeId')),
        groups: items(fields['groups'], at(path, 'groups'), (row, place) => {
            const g = record(row, place);
            return {
                group: wholeNumber(g['group'], at(place, 'group')),
                leftOut: items(g['leftOut'], at(place, 'leftOut'), (top, key) => {
                    const left = record(top, key);
                    return { part: filledText(left['part'], at(key, 'part')),
                        reason: oneOf(['rule', 'nothing_to_show'], left['reason'], at(key, 'reason')) };
                }),
            };
        }),
    };
}

export function pageChecks(client: JsonClient, url: (name: EditorEndpointName) => string, id: number): CheckReader {
    return {
        async read(token, signal) {
            const get = async (name: 'checks' | 'barParts') => {
                const base = url(name);
                const query = new URLSearchParams({ id: String(id), draft: token });
                const value = await client.get(base + (base.includes('?') ? '&' : '?') + query, {
                    signal, timeoutMs: READ_DEADLINE_MS, answered: [410],
                });
                const result = record(value, '$');
                if (result['refused'] !== undefined) {
                    oneOf(['expired_draft'], result['refused'], 'refused');
                    return null;
                }
                return result;
            };
            const [checks, parts] = await Promise.all([get('checks'), get('barParts')]);
            if (!checks || !parts) {
                return 'expired';
            }
            return { findings: items(checks['findings'], 'findings', finding), bars: items(parts['stores'], 'stores', bar) };
        },
    };
}
