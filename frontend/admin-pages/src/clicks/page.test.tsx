/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { KitProvider } from '@hryvinskyi/admin-ui';
import { createTestGlyphs } from '@hryvinskyi/admin-ui/testing';
import {
    barItemPicked, drawn, readToThePreview, ready, type FromThePreview,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { editorDocument } from '../test/editor-document-fixtures.ts';
import { testKit } from '../test/editor-harness.tsx';
import { counted, destination, sample, series } from './fixtures.ts';

afterEach(cleanup);
const glyphs = createTestGlyphs(['menu_open', 'download', 'show_chart', 'table_rows', 'ads_click', 'leaderboard',
    'mobile', 'desktop_windows', 'arrow_upward', 'arrow_downward', 'arrow_forward', 'shield', 'lightbulb',
    'visibility_off', 'hourglass_empty', 'expand_less', 'expand_more', 'close', 'info'],
['check_circle', 'error', 'warning']);
/* A phrase that is not named here is shown as its key. */
const phrases = {
    'clicks.success.other': '%1 links, %2 days, %3', 'clicks.hits.other': '%1 clicks', 'clicks.live.now': 'live %1', 'clicks.regular': 'Regular menu',
    'clicks.off.since': 'off since %1', 'clicks.pick.one': 'rank %2', 'clicks.pick.other': 'rank %2',
};

async function draw(changes: object = {}) {
    const { clicksPage } = await import('./page.tsx');
    const page = {
        ...editorDocument({ ...sample, ...changes }, phrases),
        routes: { 'hryvinskyi_mega_menu/clicks/index': '/clicks', 'hryvinskyi_mega_menu/suggestions/index': '/ideas',
            'hryvinskyi_mega_menu/menus/index': '/menus' },
        permissions: { config: false },
    };
    const moves: string[] = [];
    const files: [string, string][] = [];
    render(<KitProvider kit={testKit()}><glyphs.Provider>
        {clicksPage(page, href => moves.push(href), (name, text) => files.push([name, text]))}
    </glyphs.Provider></KitProvider>);
    return { moves, files };
}

const button = (name: string) => screen.getByRole('button', { name });
const rowsOf = (name: string) => within(screen.getByRole('table', { name })).getAllByRole('row').slice(1);
const locked = (label: string) => screen.getByLabelText(label).hasAttribute('disabled');

it('the chart, its table and the export show the days and the screen that are chosen', async () => {
    const { files } = await draw({ map: null });
    fireEvent.click(button('clicks.seven'));
    fireEvent.click(button('clicks.phones'));
    const plot = screen.getByLabelText('clicks.plot');
    fireEvent.keyDown(plot, { key: 'ArrowLeft' });
    assert.match(screen.getByRole('status').textContent ?? '', /28 Mar.*6.*live Regular menu/);
    fireEvent.keyDown(plot, { key: 'ArrowLeft' });
    assert.match(screen.getByRole('status').textContent ?? '', /27 Mar.*0.*live Spring/);
    fireEvent.keyDown(plot, { key: 'Escape' });
    assert.equal(screen.queryByRole('status')?.textContent, undefined);
    fireEvent.click(button('clicks.table'));
    const daily = rowsOf('clicks.trend').map(row => row.textContent);
    assert.deepEqual([daily.length, daily[0], daily[1]],
        [7, 'Sat 28 Mar60Regular menu', 'Fri 27 Mar00Spring']);
    fireEvent.click(button('clicks.export'));
    assert.equal(files[0]?.[0], 'menu-clicks-2026-03-22-to-2026-03-28.csv');
    assert.equal(screen.getByRole('status').textContent, '6 links, 7 days, menu-clicks-2026-03-22-to-2026-03-28.csv');
});

/** The page of the shop that draws the menu: what the page told it, and what it says. */
function shop() {
    const told: unknown[] = [];
    const source = { postMessage: (message: unknown) => told.push(message) };
    Object.defineProperty(screen.getByTitle('clicks.frame'), 'contentWindow', { value: source, configurable: true });
    const say = (data: FromThePreview) => act(() => {
        const event = new MessageEvent('message', { origin: 'https://shop.test', data });
        Object.defineProperty(event, 'source', { value: source });
        window.dispatchEvent(event);
    });
    const shown = () => {
        const last = readToThePreview(told.at(-1));
        return last?.type === 'figures' ? { open: last.open, x: last.entries.find(({ link }) => link === 'x') } : null;
    };
    return { say, shown };
}

const listed = () => screen.getByLabelText<HTMLSelectElement>('clicks.item').value;
const ranked = () => screen.getAllByRole('button', { pressed: true }).map(row => row.getAttribute('aria-label'))
    .filter(label => label?.startsWith('rank'));

it('an item picked in the ranking, in the list or on the menu is open in all three', async () => {
    await draw({ links: [...sample.links, destination('C', 'C', 'Sale', { barTitle: 'Sale' })] });
    const { say, shown } = shop();
    await say(ready());
    assert.deepEqual([listed(), ranked(), shown()?.open], ['A', ['rank Bags'], 'A']);
    await say(barItemPicked('B'));
    assert.deepEqual([listed(), ranked(), shown()?.open], ['B', ['rank Gear'], 'B']);
    await act(() => { fireEvent.click(button('rank Bags')); });
    assert.deepEqual([listed(), shown()?.open], ['A', 'A']);
    await act(() => { fireEvent.change(screen.getByLabelText('clicks.item'), { target: { value: 'B' } }); });
    assert.deepEqual([ranked(), shown()?.open], [['rank Gear'], 'B']);
    await say(barItemPicked('C'));
    assert.deepEqual([listed(), ranked(), shown()?.open], ['B', ['rank Sale'], 'B'], 'Nothing opens under it, so what is open stays.');
});

it('the figures on the menu follow the screen that is chosen, on the same drawing', async () => {
    await draw();
    const { say, shown } = shop();
    await say(ready());
    assert.deepEqual(shown()?.x, { top: 'A', link: 'x', text: '3', share: 1 });
    await act(() => { fireEvent.click(button('clicks.phones')); });
    assert.deepEqual(shown()?.x, { top: 'A', link: 'x', text: '0', share: 0 });
    assert.ok(screen.getByText(/clicks\.drawer/));
});

it('a menu that can no longer be drawn is loaded again under the filters that are set', async () => {
    const { moves } = await draw();
    fireEvent.click(button('clicks.wide'));
    await shop().say(drawn('t', 'expired'));
    fireEvent.click(button('clicks.frame.retry'));
    assert.deepEqual(moves, ['/clicks?menu=7&days=30&device=wide']);
});

it('a menu that no store view shows as it was written is not drawn, and its figures stay', async () => {
    await draw({ map: null });
    assert.ok(screen.getByText('clicks.noMap'));
    assert.equal(screen.queryAllByTitle('clicks.frame').length, 0);
    assert.equal(rowsOf('clicks.links').length, 6);
});

it('the suggestions are opened where the one that is told waits', async () => {
    await draw({ ideas: { store: 3, items: [{ part: '', into: '', title: 'Add Straps', text: '184 searches.' }] } });
    assert.ok(screen.getByText('Add Straps'));
    assert.equal(screen.getByRole('link', { name: 'clicks.ideas' }).getAttribute('href'), '/ideas?menu=7&store=3');
});

it('the links are sorted before the first ten are taken, and the rest follow on demand', async () => {
    const extra = Array.from({ length: 5 }, (_, i) => destination('B', String(i), 'AA' + i));
    await draw({ links: [...sample.links, ...extra] });
    const cell = (index: number) => rowsOf('clicks.links')[0]?.querySelectorAll('[role=cell], td')[index]?.textContent;
    assert.equal(rowsOf('clicks.links').length, 10);
    fireEvent.click(button('clicks.sort.title'));
    assert.equal(cell(0), 'AA0');
    fireEvent.click(button('clicks.more'));
    assert.equal(rowsOf('clicks.links').length, 11);
    fireEvent.click(button('clicks.sort.phones'));
    assert.equal(cell(4), '100%');
    fireEvent.click(button('clicks.fewer'));
    assert.equal(rowsOf('clicks.links').length, 10);
});

it('another store view keeps the days and the screen, and the page waits for it', async () => {
    const { moves } = await draw();
    fireEvent.click(button('clicks.wide'));
    fireEvent.click(button('clicks.quarter'));
    fireEvent.change(screen.getByLabelText('clicks.store'), { target: { value: '2' } });
    assert.deepEqual(moves, ['/clicks?menu=7&store=2&days=90&device=wide']);
    assert.ok(screen.getByLabelText('clicks.loading'));
});

it('the menu is chosen only where there is another one', async () => {
    await draw();
    assert.equal(locked('clicks.menu'), false);
    cleanup();
    await draw({ menus: [{ id: 7, name: 'Main' }] });
    assert.equal(locked('clicks.store'), false);
    assert.equal(screen.queryAllByLabelText('clicks.menu').length, 0);
});

it('with nothing counted no filter answers, and a published menu is not called unpublished', async () => {
    await draw({ counted: null, menus: [{ id: 7, name: 'Main' }] });
    assert.deepEqual(['clicks.seven', 'clicks.phones', 'clicks.export'].map(name => button(name).hasAttribute('disabled')),
        [true, true, true]);
    assert.ok(locked('clicks.store'));
    assert.ok(screen.getByText('clicks.empty.published'));
    cleanup();
    await draw({ counted: null, published: false });
    assert.ok(screen.getByText('clicks.empty.note'));
});

it('a store view or a menu without clicks can be left again', async () => {
    await draw({ counted: null, store: 2 });
    assert.deepEqual([locked('clicks.store'), locked('clicks.menu')], [false, false]);
});

it('while counting is off its day is said when it is known, and nothing that was counted is shown', async () => {
    await draw({ off: true, offSince: '2025-11-09' });
    assert.ok(screen.getByText('off since 9 November 2025'));
    assert.equal(screen.queryAllByRole('table').length, 0);
    assert.equal(screen.queryAllByText('clicks.openSettings').length, 0);
    cleanup();
    await draw({ off: true, offSince: null });
    assert.ok(screen.getByText('clicks.off.note'));
});

it('the first day is shown as it goes', async () => {
    const first = { ...counted, since: '2026-03-28', today: true, clicks: series(1, { 0: 5 }), live: [5] };
    await draw({ counted: first });
    assert.ok(screen.getByText('clicks.scope.today'));
    fireEvent.click(button('clicks.table'));
    assert.deepEqual(rowsOf('clicks.trend').map(row => row.textContent), ['Sat 28 Mar5–Regular menu']);
});

it('an unreadable report offers to read it again', async () => {
    await draw({ counted: { to: 'invalid' } });
    assert.ok(screen.getByRole('alert'));
    assert.equal(screen.getByRole('link', { name: 'clicks.retry' }).getAttribute('href'), '/clicks');
});
