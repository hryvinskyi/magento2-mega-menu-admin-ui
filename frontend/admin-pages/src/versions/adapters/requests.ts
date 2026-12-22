/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    at, bool, ContractError, DEFAULT_DEADLINE_MS, filledText, items, nullable, oneOf, READ_DEADLINE_MS, record,
    text, wholeNumber, type JsonClient,
} from '@hryvinskyi/admin-ui';
import { pendingTime } from '../../shared/adapters/version.ts';
import { readVersions, type VersionsDocument } from './document.ts';
import { storedChecks } from './stored-checks.ts';

function address(value: unknown, path: string) {
    const url = filledText(value, path);
    if (!['https:', 'http:'].includes(new URL(url).protocol)) throw new ContractError(path, 'a web address');
    return url;
}

function dayVersion(value: unknown, path: string) {
    const fields = record(value, path);
    return {
        kind: oneOf(['regular', 'campaign'] as const, fields['kind'], at(path, 'kind')),
        name: text(fields['name'], at(path, 'name')),
        number: nullable(fields['number'], at(path, 'number'), wholeNumber),
    };
}

function daySpan(value: unknown, path: string) {
    const fields = record(value, path);
    return {
        from: nullable(fields['from'], at(path, 'from'), filledText),
        until: nullable(fields['until'], at(path, 'until'), filledText),
        version: nullable(fields['version'], at(path, 'version'), dayVersion),
        kept: bool(fields['kept'], at(path, 'kept')),
        bar: items(fields['bar'], at(path, 'bar'), (entry, place) => {
            const item = record(entry, place);
            return { title: text(item['title'], at(place, 'title')), badge: text(item['badge'], at(place, 'badge')) };
        }),
    };
}

export type Write = 'scheduleCampaign' | 'publish' | 'publishCancel' | 'restoreDraft' | 'runAgain' | 'endNow' | 'unschedule'
    | 'deleteCampaign';
const refusals = new Map(Object.entries({
    stale_draft: 'versions.stale', campaign_not_live: 'versions.notLive', not_regular: 'versions.notRegular',
    nothing_to_publish: 'editor.publish.nothingToPublish', time_not_ahead: 'schedule.ahead',
    publish_not_allowed: 'versions.notAllowed',
    at: 'schedule.invalid', startsAt: 'schedule.invalid', endsAt: 'schedule.invalid',
}));

export function requests(post: JsonClient['post'], url: VersionsDocument['url'], formKey: string) {
    return {
        async day(day: string, signal: AbortSignal) {
            const answer = record(await post(url('day'), { day }, { signal, timeoutMs: READ_DEADLINE_MS }), '$');
            return items(answer['spans'], 'spans', daySpan);
        },
        /** The page's document as it stands now. */
        async read(signal: AbortSignal) {
            const answer = record(await post(url('read'), {}, { signal, timeoutMs: READ_DEADLINE_MS }), '$');
            return readVersions(answer['document'], 'document');
        },
        /** The checks the stored draft fails, worded in the admin's locale. */
        async failedChecks(locale: string, signal: AbortSignal) {
            const review = await post(url('review'), {}, { signal, timeoutMs: READ_DEADLINE_MS });
            return storedChecks(review, { formKey, locale, signal });
        },
        async compare(version: number, signal: AbortSignal) {
            const answer = record(await post(url('compare'), { version }, { signal, timeoutMs: READ_DEADLINE_MS }), '$');
            const regular = nullable(answer['regular'], 'regular', address);
            const selected = nullable(answer['selected'], 'selected', address);
            return regular && selected ? { regular, selected } : null;
        },
        async write(action: Write, body: object, signal: AbortSignal) {
            const answer = record(await post(url(action), body, {
                signal, answered: [400, 409, 422], timeoutMs: DEFAULT_DEADLINE_MS,
            }), '$');
            const code = answer['refused'] ?? answer['error'];
            if (action === 'publish' && code === 'stale_draft') return { staleDraft: true };
            if (code !== undefined) return { error: refusals.get(text(code, 'code')) ?? 'versions.failed' };
            if (action === 'publish' || action === 'publishCancel') {
                if (action === 'publish') wholeNumber(answer['version'], 'version');
                const pending = pendingTime(answer['pending'], 'pending');
                if (('at' in body) !== !!pending) throw new ContractError('pending', 'the publication time');
                return { settled: { pending } };
            }
            return { data: readVersions(answer['document'], 'document') };
        },
    };
}
export type Requests = ReturnType<typeof requests>;
