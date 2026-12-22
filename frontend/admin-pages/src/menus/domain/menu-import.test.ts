/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Importing a file, as a person goes through it: a file is chosen and read, the server says what it holds or refuses
 * it, the person decides what becomes of each link this shop does not have, and the import runs. Only the moments
 * and the decisions are here; what is sent and what is said are the page's.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    canRun,
    choiceOf,
    effectOf,
    fileLine,
    kilobytes,
    missingPlaces,
    NO_FILE,
    offeredChoices,
    sentChoices,
    stepImport,
    type ImportEvent,
    type ImportPreview,
    type ImportState,
    type MissingLink,
} from './menu-import.ts';

const LIMIT = 2 * 1024 * 1024;

const link = (fields: Partial<MissingLink>): MissingLink => ({
    key: 'cat:outlet',
    kind: 'cat',
    label: 'outlet',
    usedIn: ['Sale › “Outlet”'],
    address: '/outlet.html',
    suggested: 'leaveOut',
    submenu: false,
    block: false,
    holders: [],
    ...fields,
});
const outlet = link({ holders: [{ title: 'Sale', links: [] }] });
const lookbook = link({
    key: 'cms:lookbook-ss27', kind: 'cms', label: 'lookbook-ss27', usedIn: ['About'], address: '/lookbook-ss27', suggested: 'keepAddress',
});
const unkeepable = link({ key: 'cat:women/sale', label: 'women/sale', usedIn: ['Women'], address: '', suggested: 'keepAddress' });

const preview = (missing: readonly MissingLink[] = [outlet, lookbook], shop = 'staging.linden-co.example', exported = '16 Nov 2026'): ImportPreview => ({
    menus: [{
        name: 'Main menu',
        code: 'main-menu',
        versions: ['Regular menu', 'Black Friday', 'Christmas gifting'],
        undated: [],
        bar: 10,
        withSubmenu: 3,
        links: 41,
        found: 39,
    }],
    missing,
    shop,
    exported,
});

const file = (size = 38_000, name = 'main-menu-staging.json') => ({ name, size });

/** The state after each event in turn, from no file. */
const after = (...events: readonly ImportEvent[]): ImportState => events.reduce(stepImport, NO_FILE);

const chosen = (size?: number, name?: string): ImportEvent => ({ type: 'chosen', file: file(size, name), limit: LIMIT });
const previewed = (missing?: readonly MissingLink[]): ImportEvent => ({ type: 'previewed', preview: preview(missing) });

describe('a file chosen to import', () => {
    it('is read when it is as large as the limit, and refused unread when it is one byte larger', () => {
        assert.deepEqual(after(chosen(LIMIT)), { step: 'reading', file: file(LIMIT) });
        assert.deepEqual(after(chosen(LIMIT + 1)), {
            step: 'refused',
            file: file(LIMIT + 1),
            refusal: { code: 'tooLarge', limit: LIMIT },
        });
        assert.equal(canRun(after(chosen(LIMIT + 1))), false);
    });

    it('that the server cannot take as a menu export cannot be run, and another file can be chosen after it', () => {
        const refused = after(chosen(12_000, 'navigation-export.json'), { type: 'refused', refusal: { code: 'notExport', firstMember: 'navigation' } });
        assert.deepEqual(refused, {
            step: 'refused',
            file: file(12_000, 'navigation-export.json'),
            refusal: { code: 'notExport', firstMember: 'navigation' },
        });
        assert.equal(canRun(refused), false);

        const another = [chosen(12_000, 'navigation-export.json'), { type: 'refused', refusal: { code: 'notExport', firstMember: 'navigation' } } as const, chosen(), previewed()];
        assert.equal(after(...another).step, 'previewed');
        assert.equal(canRun(after(...another)), true);
    });
});

describe('the links a good file has to things this shop does not have', () => {
    it('each start with the way the server suggests, and every one of them is sent with its choice', () => {
        const state = after(chosen(), previewed());

        assert.deepEqual([choiceOf(state, outlet.key), choiceOf(state, lookbook.key)], ['leaveOut', 'keepAddress']);
        assert.deepEqual(sentChoices(state), { 'cat:outlet': 'leaveOut', 'cms:lookbook-ss27': 'keepAddress' });
        assert.deepEqual(effectOf(state, lookbook), { code: 'keepAddress', address: '/lookbook-ss27' });
    });

    it('say what the chosen way does, and a change of choice changes it and what is sent', () => {
        const state = after(chosen(), previewed(), { type: 'picked', key: lookbook.key, choice: 'leaveOut' });

        assert.deepEqual(effectOf(state, lookbook), { code: 'leaveOut', rest: [], submenu: false, block: false });
        assert.deepEqual(sentChoices(state), { 'cat:outlet': 'leaveOut', 'cms:lookbook-ss27': 'leaveOut' });
    });

    it('name the item of the bar whose rest arrives, unless another link left out takes that item away', () => {
        const under = link({ holders: [{ title: 'About', links: [lookbook.key] }], submenu: true });
        const kept = after(chosen(), previewed([under, lookbook]));
        const gone = stepImport(kept, { type: 'picked', key: lookbook.key, choice: 'leaveOut' });

        assert.deepEqual(effectOf(kept, under), { code: 'leaveOut', rest: ['About'], submenu: true, block: false });
        assert.deepEqual(effectOf(gone, under), { code: 'leaveOut', rest: [], submenu: true, block: false });
    });

    it('are counted by the places they are linked from, as the links found are', () => {
        const twice = preview([outlet]);
        assert.equal(missingPlaces({ ...twice, menus: twice.menus.map((menu) => ({ ...menu, links: 41, found: 38 })) }), 3);
    });

    it('offer only leaving the link out when it has no address to keep, and keep it left out when asked to keep it', () => {
        const state = after(chosen(), previewed([unkeepable]), { type: 'picked', key: unkeepable.key, choice: 'keepAddress' });

        assert.deepEqual([offeredChoices(unkeepable), offeredChoices(outlet)], [['leaveOut'], ['leaveOut', 'keepAddress']]);
        assert.equal(choiceOf(state, unkeepable.key), 'leaveOut');
    });
});

describe('running the import', () => {
    it('cannot be run again while it runs, and once it failed it keeps the file, its preview and the choices to run again', () => {
        const picked: ImportEvent = { type: 'picked', key: outlet.key, choice: 'keepAddress' };
        const running = after(chosen(), previewed(), picked, { type: 'started' });
        assert.equal(running.step, 'importing');
        assert.equal(canRun(running), false);

        const failed = stepImport(running, { type: 'failed' });

        assert.equal(failed.step, 'failed');
        assert.equal(canRun(failed), true);
        assert.deepEqual(sentChoices(failed), { 'cat:outlet': 'keepAddress', 'cms:lookbook-ss27': 'keepAddress' });
    });
});

describe('the line under the file\'s name', () => {
    it('tells the size alone when the server cannot say where and when the file was exported', () => {
        const state = after(chosen(38_000), { type: 'previewed', preview: preview([outlet], '', '16 Nov 2026') });

        assert.deepEqual(fileLine(state), { code: 'size', kilobytes: 38 });
    });
});

describe('the size of a file', () => {
    it('is told in whole kilobytes, rounded up', () => {
        assert.deepEqual([kilobytes(1), kilobytes(1024), kilobytes(1025)], [1, 1, 2]);
    });
});
