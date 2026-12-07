/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where the Menus page opens and where reading the menus again leaves it: the menus the page printed, or the failure
 * when what it printed does not read as the page's document; and a reading that fails or answers anything else than
 * the document ends in the failure, never in a half-read list.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLatestRequest, RequestError } from '@hryvinskyi/admin-ui';
import { mainMenu, menusData, menusUrl } from '../../test/menus-fixtures.ts';
import { scriptedClient } from '../../test/scripted-client.ts';
import { pageMenusClient } from '../adapters/menus-client.ts';
import { openMenus, reduceMenus, reloadMenus, type MenusEvent, type MenusPageState } from './menus-state.ts';

const withoutIdentifier = Object.fromEntries(Object.entries(mainMenu()).filter(([key]) => key !== 'code'));

describe('the Menus page as it opens', () => {
    it('opens on the menus the page printed, in the order printed', () => {
        const reported: unknown[] = [];

        const state = openMenus(pageMenusClient(scriptedClient().client, menusUrl, menusData()), (error) => void reported.push(error));

        assert.equal(state.status, 'ready');
        assert.deepEqual(
            state.status === 'ready' ? state.data.menus.map((menu) => menu.code) : [],
            ['footer-links', 'main-menu', 'spare-menu', 'winter-menu'],
        );
        assert.deepEqual(reported, []);
    });

    const unreadable: readonly (readonly [string, Record<string, unknown>])[] = [
        ['a document without its menus', menusData({ menus: undefined })],
        ['a menu without its identifier', menusData({ menus: [withoutIdentifier] })],
    ];
    for (const [what, printed] of unreadable) {
        it(`opens on the failure for ${what}, and reports why`, () => {
            const reported: unknown[] = [];

            const state = openMenus(pageMenusClient(scriptedClient().client, menusUrl, printed), (error) => void reported.push(error));

            assert.deepEqual(state, { status: 'failed', failure: { kind: 'server', reason: null } });
            assert.equal(reported.length, 1);
        });
    }
});

describe('reading the menus again', () => {
    const failures: readonly (readonly [string, (script: ReturnType<typeof scriptedClient>) => void, string])[] = [
        ['a request the server refuses', (script) => script.refuse(new RequestError('expired')), 'expired'],
        ['an answer that is not the document', (script) => script.answer({ menus: 'none' }), 'server'],
    ];
    for (const [what, settle, kind] of failures) {
        it(`ends in the failure after ${what}`, async () => {
            const script = scriptedClient();
            let state: MenusPageState = { status: 'ready', data: openReady() };
            const seen: string[] = [];
            const dispatch = (event: MenusEvent): void => {
                state = reduceMenus(state, event);
                seen.push(state.status);
            };

            const reading = reloadMenus(pageMenusClient(script.client, menusUrl, menusData()), createLatestRequest(() => undefined), dispatch);
            settle(script);
            await reading;

            assert.deepEqual(seen, ['loading', 'failed']);
            assert.deepEqual(state, { status: 'failed', failure: { kind, reason: null } });
        });
    }
});

/** The menus of the fixture, read as the page reads them. */
function openReady() {
    const state = openMenus(pageMenusClient(scriptedClient().client, menusUrl, menusData()), () => undefined);
    if (state.status !== 'ready') {
        throw new Error('The fixture does not read as the page\'s document');
    }
    return state.data;
}
