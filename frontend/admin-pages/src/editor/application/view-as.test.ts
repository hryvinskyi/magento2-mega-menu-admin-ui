/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the screen asks the server when the preview is to be drawn for another visit, and who is offered to be looked
 * at when a part is hidden: one question for each choice, and no answer to an older question taking the place of the
 * newer one's.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLatestRequest } from '@hryvinskyi/admin-ui';
import type { WhoSeesAnswer } from '../domain/view-as-offer.ts';
import {
    offerFor,
    viewedAddress,
    type AddressAsk,
    type PreviewAddressing,
    type RuleSeeing,
} from './view-as.ts';

const ASK: AddressAsk = { storeId: 1, groupId: 2, day: '2026-12-10', page: 'cart' };

interface Pending<T> {
    resolve(value: T): void;
}

/** A server whose answers wait for the test, so a question can be answered after a newer one was asked. */
function addressing(): { readonly port: PreviewAddressing; readonly asked: AddressAsk[]; readonly waiting: Pending<string | null>[] } {
    const asked: AddressAsk[] = [];
    const waiting: Pending<string | null>[] = [];
    const port: PreviewAddressing = {
        addressOf: (ask: AddressAsk): Promise<string | null> => {
            asked.push(ask);

            return new Promise<string | null>((resolve) => void waiting.push({ resolve }));
        },
    };

    return { port, asked, waiting };
}

describe('the address a visit is drawn at', () => {
    it('is asked of the server once for the visit, and comes back under the visit’s own key', async () => {
        const server = addressing();
        const request = createLatestRequest(() => undefined);

        const answer = viewedAddress(server.port, request, 'k1', ASK);
        server.waiting[0]?.resolve('https://shop.test/preview?sig=a');

        assert.deepEqual(server.asked, [ASK]);
        assert.deepEqual(await answer, { key: 'k1', address: 'https://shop.test/preview?sig=a' });
    });

    it('is dropped when the visit was changed again before the server answered', async () => {
        const server = addressing();
        const request = createLatestRequest(() => undefined);

        const older = viewedAddress(server.port, request, 'older', ASK);
        const newer = viewedAddress(server.port, request, 'newer', { ...ASK, groupId: 1 });
        server.waiting[1]?.resolve('https://shop.test/preview?sig=new');
        server.waiting[0]?.resolve('https://shop.test/preview?sig=old');

        assert.equal(await older, null);
        assert.deepEqual(await newer, { key: 'newer', address: 'https://shop.test/preview?sig=new' });
    });

    it('is nothing when the server has no address for the visit', async () => {
        const server = addressing();
        const answer = viewedAddress(server.port, createLatestRequest(() => undefined), 'k1', ASK);
        server.waiting[0]?.resolve(null);

        assert.equal(await answer, null);
    });

    it('is nothing, and the fault is reported, when the question fails', async () => {
        const faults: unknown[] = [];
        const failing: PreviewAddressing = { addressOf: (): Promise<string | null> => Promise.reject(new Error('offline')) };

        const answer = await viewedAddress(failing, createLatestRequest((error) => void faults.push(error)), 'k1', ASK);

        assert.equal(answer, null);
        assert.equal(faults.length, 1);
    });
});

describe('the group a hidden part is offered to be seen as', () => {
    const table: WhoSeesAnswer = {
        stretches: [{ from: '2026-12-10', to: null }],
        rows: [{ groupId: 2, name: 'Wholesale', shown: [true] }],
    };

    it('is worked out from the server’s table for the part’s own rule, on the page looked at', async () => {
        const asked: unknown[] = [];
        const seeing: RuleSeeing = {
            whoSees: (rule, storeId, page): Promise<WhoSeesAnswer> => {
                asked.push({ rule, storeId, page });

                return Promise.resolve(table);
            },
        };

        const offer = await offerFor(
            seeing,
            createLatestRequest(() => undefined),
            { rule: { k: 'all' }, storeId: 1, page: 'cart', today: '2026-12-10' },
        );

        assert.deepEqual(asked, [{ rule: { k: 'all' }, storeId: 1, page: 'cart' }]);
        assert.deepEqual(offer, { groupId: 2, name: 'Wholesale', day: null });
    });

    it('is nothing when the table cannot be had', async () => {
        const seeing: RuleSeeing = { whoSees: (): Promise<WhoSeesAnswer> => Promise.reject(new Error('offline')) };

        const offer = await offerFor(
            seeing,
            createLatestRequest(() => undefined),
            { rule: {}, storeId: 1, page: 'home', today: '2026-12-10' },
        );

        assert.equal(offer, null);
    });
});
