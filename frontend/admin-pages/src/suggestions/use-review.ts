/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { failureOf } from '@hryvinskyi/admin-ui';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { lookedAgain, rowsFor, selection, waiting, type Edit, type Filter, type Item, type Review, type Scope } from './domain/review.ts';
import { Conflict, Invalid, type Client, type Write } from './requests.ts';

export interface Clock {
    now(): number;
    later(callback: () => void): () => void;
}

interface Receipt {
    message: string;
    args: string[];
    /** The number the sentence is about, where its form depends on one. */
    count?: number;
    draft?: { version: number | null };
}

const expired = (error: unknown) => ['forbidden', 'expired'].includes(failureOf(error).kind);

export function useReview(scope: Scope | null, client: Client, clock: Clock) {
    const [review, show] = useState<Review | null>(null);
    const [filter, choose] = useState<Filter>('all');
    const [edit, change] = useState<Edit | null>(null);
    const [preview, compare] = useState<string | null>(null);
    const [busy, saving] = useState(false);
    const [error, fail] = useState('');
    const [receipt, report] = useState<Receipt | null>(null);
    /** How many are waiting, by the last answer that said so; a look that is under way does not. */
    const [known, tell] = useState<number | null>(null);
    const active = useRef<AbortController | null>(null);
    const timer = useRef<(() => void) | null>(null);
    const writing = useRef(false);
    /** The suggestions that were waiting when a new look was asked for; null when none was. */
    const asked = useRef<string[] | null>(null);

    function stop() {
        active.current?.abort();
        timer.current?.();
        timer.current = null;
    }

    /** Reads the review; one that is kept stays on the page until the answer is there. */
    async function read(start = clock.now(), keep = false, previous: Filter = 'all') {
        if (!scope || writing.current) return;
        stop();
        const request = new AbortController();
        active.current = request;
        fail('');
        if (!keep) {
            compare(null);
            show(null);
        }
        try {
            const data = await client.review(scope, request.signal);
            if (request.signal.aborted) return;
            show(data);
            if (!waiting(data)) tell(data.items.length);
            choose(rowsFor(data.items, previous).length ? previous : 'all');
            if (waiting(data)) {
                timer.current = clock.later(() => {
                    if (request.signal.aborted) return;
                    if (clock.now() - start >= 120000) {
                        stop();
                        fail('timeout');
                    } else {
                        void read(start, true, previous);
                    }
                });
            } else if (asked.current) {
                if (data.state === 'ready') report({ ...lookedAgain(asked.current, data.items), args: [] });
                asked.current = null;
            }
        } catch (reason) {
            if (!request.signal.aborted) {
                show(null);
                tell(null);
                fail(expired(reason) ? 'expired' : 'readFailed');
            }
        }
    }

    useLayoutEffect(() => {
        asked.current = null;
        saving(false);
        tell(null);
        report(null);
        change(null);
        compare(null);
        choose('all');
        fail('');
        show(null);
        void read();
        return stop;
    }, [scope, client, clock]);

    const locked = busy || ['stale', 'writeFailed', 'expired'].includes(error);
    async function write(
        action: Write, body: object, answered: string[], success: (version: number | null) => Receipt | null,
    ) {
        if (!review || waiting(review) || locked || writing.current) return;
        writing.current = true;
        stop();
        const request = new AbortController();
        active.current = request;
        saving(true);
        compare(null);
        report(null);
        fail('');
        try {
            const version = await client.write(action, body, request.signal);
            if (request.signal.aborted) return;
            report(success(version));
            asked.current = action === 'refresh' ? review.items.map(item => item.id) : null;
            if (edit && answered.includes(edit.id)) change(null);
        } catch (reason) {
            if (!request.signal.aborted) {
                fail(expired(reason) ? 'expired' : reason instanceof Conflict ? 'stale'
                    : action === 'refresh' ? 'refreshFailed' : reason instanceof Invalid ? 'invalid' : 'writeFailed');
            }
            if (!request.signal.aborted) saving(false);
            return;
        } finally {
            writing.current = false;
        }
        await read(clock.now(), true, filter);
        saving(false);
    }

    function accept(items: Item[], draftOf: string, view: string, replacement?: string) {
        const first = items[0];
        if (!scope || !review || !first) return;
        const separate = first.action === 'regroup';
        const said = (): Omit<Receipt, 'draft'> => {
            if (items.length > 1) return { message: 'acceptedAll', count: items.length, args: [view, draftOf] };
            if (separate) return { message: 'acceptedGroup', args: [first.proposed, draftOf] };
            return first.done ? { message: 'acceptedSaid', args: [first.done] }
                : { message: 'accepted', args: [replacement?.trim() ?? first.proposed, draftOf] };
        };
        const ids = items.map(item => item.id);
        void write('accept', {
            ...selection(scope, review), ids, ...(replacement === undefined ? {} : { text: replacement.trim() }),
        }, ids, version => ({ ...said(), draft: { version: separate ? version : null } }));
    }

    return {
        review, known, edit, preview, filter, busy, error, locked, receipt,
        dismiss: () => report(null),
        select: (kind: Filter) => { choose(kind); change(null); compare(null); },
        change, compare,
        conflict: () => { compare(null); fail('stale'); },
        reload: () => void read(),
        accept,
        reject(item: Item) {
            if (scope && review) void write('reject', { ...selection(scope, review), id: item.id },
                [item.id], () => ({ message: item.ai ? 'rejectedAi' : 'rejectedShop', args: [] }));
        },
        refresh() {
            if (!scope || !review) return;
            const initial = review.initial && (review.state === 'failed' || review.state === 'stale'
                || review.items.some(item => item.action === 'starter'));
            void write('refresh', { ...scope, initial }, [], () => null);
        },
    };
}

export type Controls = ReturnType<typeof useReview>;
