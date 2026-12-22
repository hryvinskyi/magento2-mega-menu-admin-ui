/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    at, bool, ContractError, DEFAULT_DEADLINE_MS, filledText, items, nullable, oneOf, parsePageDocument,
    READ_DEADLINE_MS, record, text, wholeNumber, type JsonClient,
} from '@hryvinskyi/admin-ui';
import { barFont, measurableBar } from '../shared/adapters/measurable-bar.ts';
import { kinds, type Change, type Item, type Provider, type Review, type Scope } from './domain/review.ts';

function count(value: unknown, path: string, minimum = 0) {
    const number = wholeNumber(value, path);
    if (!Number.isSafeInteger(number) || number < minimum) throw new ContractError(path, 'a valid count');
    return number;
}
const id = (value: unknown, path: string) => count(value, path, 1);

export const documentOf = (page: unknown) => parsePageDocument(page, {
    urls: ['review', 'bars', 'preview', 'refresh', 'accept', 'reject'],
    permissions: ['config', 'menus'],
    data(value, path) {
        const data = record(value, path);
        const models = record(data['models'], at(path, 'models'));
        return {
            menu: nullable(data['menu'], 'menu', id), store: nullable(data['store'], 'store', id),
            menus: items(data['menus'], 'menus', (value, key) => {
                const menu = record(value, key);
                return {
                    id: id(menu['id'], at(key, 'id')), name: text(menu['name'], at(key, 'name')),
                    storeIds: items(menu['storeIds'], at(key, 'storeIds'), id),
                };
            }),
            respond: bool(data['respond'], 'respond'),
            zone: filledText(data['zone'], 'zone'),
            models: { calls: nullable(models['calls'], 'calls', filledText), setUp: nullable(models['setUp'], 'setUp', filledText) },
        };
    },
});
export type Document = ReturnType<typeof documentOf>;

const changes: readonly Change[] = ['add', 'edit', 'info', 'remove'];
/** A text the engine may leave out. */
const said = (value: unknown, path: string) => value === undefined ? '' : text(value, path);

function item(value: unknown, path: string): Item {
    const row = record(value, path);
    const action = oneOf(['add', 'move', 'regroup', 'starter', 'translation', 'title'], row['action'], 'action');
    const kind = kinds[action];
    if (row['kind'] !== kind) throw new ContractError(path, 'a matching kind');
    const labels = record(row['labels'] ?? {}, at(path, 'labels'));
    const proposed = filledText(row['proposed'], 'proposed');
    return {
        id: filledText(row['id'], 'id'), action, kind, ai: bool(row['ai'], 'ai'),
        target: text(row['target'], 'target'),
        current: text(row['current'], 'current'), proposed, title: said(row['title'], 'title') || proposed,
        reason: text(row['reason'], 'reason'), note: said(row['note'], 'note'), done: said(row['done'], 'done'),
        steps: [...items(row['steps'] ?? [], at(path, 'steps'), (value, key) => {
            const step = record(value, key);
            return { icon: oneOf(changes, step['icon'], at(key, 'icon')), text: filledText(step['text'], at(key, 'text')) };
        })],
        labels: { current: said(labels['current'], 'labels'), proposed: said(labels['proposed'], 'labels') },
        letters: said(row['letters'], 'letters'), longest: bool(row['longest'] ?? false, 'longest'),
    };
}

function share(value: unknown, path: string) {
    if (typeof value !== 'number' || !(value >= 0 && value <= 1)) throw new ContractError(path, 'a part of the whole');
    return value;
}

function provider(value: unknown): Provider {
    const row = record(value, 'provider');
    return {
        available: bool(row['available'], 'available'), model: text(row['model'], 'model'),
        budget: text(row['budget'], 'budget'), spent: text(row['spent'], 'spent'),
        exhausted: bool(row['exhausted'] ?? false, 'exhausted'), unpriced: count(row['unpriced'] ?? 0, 'unpriced'),
        share: nullable(row['share'] ?? null, 'share', share),
    };
}

function read(value: unknown): Review {
    const answer = record(value, '$');
    const row = record(answer['review'], 'review');
    const signals = record(row['signals'], 'signals');
    const proposals = items(row['items'], 'items', item);
    const state = oneOf(['idle', 'queued', 'running', 'ready', 'failed', 'stale'], row['state'], 'state');
    if (new Set(proposals.map(entry => entry.id)).size !== proposals.length
        || (proposals.length && state !== 'ready' && state !== 'failed')) {
        throw new ContractError('items', 'distinct proposals ready for review');
    }
    return {
        state, items: [...proposals], initial: bool(row['initial'], 'initial'), ai: bool(row['ai'], 'ai'),
        look: oneOf(['nightly', 'asked', 'never'], row['look'], 'look'),
        generation: count(row['generation'], 'generation', proposals.length ? 1 : 0),
        revision: count(row['revision'], 'revision'), baseKey: filledText(row['baseKey'], 'baseKey'),
        askedAt: nullable(row['askedAt'], 'askedAt', text),
        accepted: count(row['accepted'], 'accepted'), rejected: count(row['rejected'], 'rejected'),
        signals: {
            from: text(signals['from'], 'from'), to: text(signals['to'], 'to'),
            terms: count(signals['terms'], 'terms'), searches: count(signals['searches'], 'searches'),
            clicks: count(signals['clicks'], 'clicks'), categories: count(signals['categories'], 'categories'),
        },
        provider: provider(answer['provider']),
    };
}

function address(value: unknown, path: string) {
    const url = new URL(filledText(value, path));
    if (!['https:', 'http:'].includes(url.protocol)) throw new ContractError(path, 'a preview address');
    return url.href;
}

export type Write = 'accept' | 'reject' | 'refresh';
export class Conflict extends Error {}
export class Invalid extends Error {}

export function requests(post: JsonClient['post'], url: Document['url']) {
    async function send(action: Write | 'preview', body: object, signal: AbortSignal) {
        const raw = await post(url(action), body, {
            signal, answered: [400, 409, 422], timeoutMs: action === 'preview' ? READ_DEADLINE_MS : DEFAULT_DEADLINE_MS,
        });
        const answer = record(raw, '$');
        if (answer['refused'] === 'stale_draft') throw new Conflict();
        if ('error' in answer || 'refused' in answer) throw new Invalid();
        return answer;
    }
    return {
        async review(scope: Scope, signal: AbortSignal) {
            return read(await post(url('review'), scope, { signal, timeoutMs: READ_DEADLINE_MS }));
        },
        /** The bars of the menu's draft in its store views, and the fonts to measure them in. */
        async bars(menu: number, signal: AbortSignal) {
            const answer = record(await post(url('bars'), { menu }, { signal, timeoutMs: READ_DEADLINE_MS }), '$');
            return { bars: items(answer['bars'], 'bars', measurableBar), fonts: items(answer['fonts'], 'fonts', barFont) };
        },
        async preview(body: object, signal: AbortSignal) {
            const answer = await send('preview', body, signal);
            return {
                before: address(answer['regular'], 'regular'), after: address(answer['selected'], 'selected'),
                open: nullable(answer['open'], 'open', filledText),
            };
        },
        async write(action: Write, body: object, signal: AbortSignal) {
            const answer = await send(action, body, signal);
            if (action === 'accept') return id(answer['version'], 'version');
            if (answer['ok'] !== true) throw new ContractError('ok', 'confirmation');
            return null;
        },
    };
}
export type Client = ReturnType<typeof requests>;
