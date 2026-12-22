/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { KitProvider } from '@hryvinskyi/admin-ui';
import { createTestGlyphs } from '@hryvinskyi/admin-ui/testing';
import { editorDocument } from '../test/editor-document-fixtures.ts';
import { testKit } from '../test/menus-harness.tsx';
import { calmDesk, overviewData } from '../test/overview-fixtures.ts';

afterEach(cleanup);
const glyphs = createTestGlyphs(['menu_open', 'storefront', 'edit', 'checklist', 'info', 'language', 'tune', 'arrow_forward',
    'arrow_upward', 'arrow_downward', 'sync', 'history', 'bolt', 'warning', 'expand_more', 'expand_less', 'search'],
['warning', 'check_circle', 'info']);
const shop = { id: 1, name: 'English', brand: 'Linden', currency: 'EUR', welcome: 'Welcome',
    home: { title: 'Autumn', heading: '', summary: '' },
    categories: [{ name: 'News', children: [] }, { name: 'Books', children: ['Poetry'] }], leftOut: 0 };
const phrases = Object.fromEntries([
    'title', 'shop', 'edit', 'now', 'store', 'preview', 'review', 'suggestions.other', 'needs', 'desk', 'calm', 'open',
    'nothing', 'versions', 'clicks', 'most', 'phones', 'setup', 'stores', 'start', 'other', 'loading', 'off', 'settings',
    'see.one', 'hits.one', 'phoneHits.one', 'noClicks', 'noStore', 'noTheme', 'first', 'noHeader', 'themeMenu', 'unpublished',
].map(key => ['overview.' + key, 'overview.' + key]));

async function draw(changes: object = {}, allowed = true) {
    const { overviewPage } = await import('./page.tsx');
    const page = {
        ...editorDocument({ ...overviewData, ...changes }, phrases),
        shell: {
            module: 'Mega Menu', page: 'Overview', storefront: 'https://shop.test/en/',
            nav: [
                { code: 'suggestions', label: 'Suggestions', url: '/suggestions', current: false, count: 9 },
                { code: 'settings', label: 'Settings', url: '/settings', current: false },
            ],
        },
        routes: Object.fromEntries(['menus', 'overview', 'clicks', 'suggestions', 'versions', 'editor']
            .map(route => ['hryvinskyi_mega_menu/' + route + '/index', '/' + route])),
        permissions: { menus: allowed, config: allowed },
    };
    const moves: string[] = [];
    render(<KitProvider kit={testKit()}><glyphs.Provider>
        {overviewPage(page, href => moves.push(href))}
    </glyphs.Provider></KitProvider>);
    return moves;
}

const href = (key: string) => screen.getByRole('link', { name: 'overview.' + key }).getAttribute('href');
const without = (at: number) => overviewData.views.map((view, index) => (index === at ? { ...view, menu: null, now: null } : view));

it('every row and figure leads to the screen that answers it, for this menu', async () => {
    await draw();
    assert.equal(href('shop'), 'https://shop.test/en/');
    assert.equal(href('edit'), '/editor?id=7&store=1');
    assert.equal(href('open'), '/editor?id=7&store=1&version=5');
    assert.equal(href('review'), '/editor?id=7&store=1');
    assert.equal(href('suggestions.other'), '/suggestions?menu=7&store=2');
    assert.equal(href('versions'), '/versions?menu=7&store=1');
    assert.equal(screen.getByText('40.0%').closest('a')?.getAttribute('href'), '/clicks?menu=7&store=1');
    assert.ok(screen.getByText('+25.0%'));
});

it('picking a store view shows its menu in place, and leaves the desk as it is', async () => {
    const moves = await draw();
    assert.equal(screen.getByTitle('overview.preview').getAttribute('src'), 'https://shop.test/preview');
    fireEvent.click(screen.getByRole('tab', { name: 'Deutsch' }));
    assert.equal(screen.getByTitle('overview.preview').getAttribute('src'), 'https://shop.test/outlet');
    assert.equal(href('shop'), 'https://shop.test/de/');
    assert.equal(href('edit'), '/editor?id=9&store=2');
    assert.equal(href('review'), '/editor?id=7&store=1');
    assert.deepEqual(moves, []);
});

it('the arrow keys move between the store views and keep the focus on the one picked', async () => {
    await draw();
    const first = screen.getByRole('tab', { name: 'English' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    const last = screen.getByRole('tab', { name: 'Deutsch' });
    assert.equal(last.getAttribute('aria-selected'), 'true');
    assert.ok(document.activeElement === last, 'the last control holds the focus');
});

it('the menu of another store view opens its own overview, drawn as loading until it arrives', async () => {
    const moves = await draw();
    assert.ok(screen.getByRole('link', { name: /^Suggestions.*9$/ }));
    fireEvent.click(screen.getByRole('link', { name: 'Outlet' }));
    assert.deepEqual(moves, ['/overview?menu=9&store=2']);
    assert.ok(screen.getAllByLabelText('overview.loading').length > 0);
    assert.ok(!screen.queryByText('overview.edit'));
    assert.ok(screen.getByRole('link', { name: 'Suggestions' }), 'what waits for the menu left behind is not told of the next one');
});

it('many store views are picked from a list instead of a row of tabs', async () => {
    const [view] = overviewData.views;
    await draw({ views: Array.from({ length: 9 }, (_, index) => ({ ...view, id: index + 1, name: 'View ' + index })) });
    assert.equal(screen.queryAllByRole('tab').length, 0);
    assert.equal(within(screen.getByLabelText('overview.store')).getAllByRole('option').length, 9);
});

it('a quiet desk and empty period show neither a false winner nor a comparison', async () => {
    await draw({ ...calmDesk, course: [], clicks: { total: 0, phones: 0, top: null, hits: 0, previous: null } });
    assert.ok(screen.getByText('overview.calm'));
    assert.ok(screen.getByText('overview.nothing'));
    assert.ok(screen.getByText('overview.noClicks'));
    assert.doesNotMatch(document.body.textContent ?? '', /Infinity|NaN|%/);
});

it('a period that follows an empty one shows no change in percent', async () => {
    await draw({ clicks: { ...overviewData.clicks, previous: 0 } });
    assert.doesNotMatch(document.body.textContent ?? '', /Infinity|NaN|\+/);
});

it('a single click is told as one', async () => {
    await draw({ clicks: { total: 1, phones: 0, top: 'Bags', hits: 1, previous: null } });
    assert.ok(screen.getByText('overview.hits.one'));
    assert.ok(screen.getByText('overview.phoneHits.one'));
});

it('a shop that does not count clicks says so where the figures would be', async () => {
    await draw({ clicks: null });
    assert.ok(screen.getByText('overview.off'));
    assert.ok(!screen.queryByText('overview.most'));
});

it('a first visit offers the catalogue and the other ways to start, beside the header the theme draws', async () => {
    await draw({ first: true, menu: null, views: without(0), shops: [shop] });
    assert.equal(href('start'), '/menus?create=1');
    assert.equal(href('other'), '/menus');
    assert.ok(screen.getByText('Poetry'));
    assert.ok(!screen.queryByText('overview.shop'));
});

it('a viewer sees the catalogue without creation or settings actions', async () => {
    await draw({ first: true, menu: null, views: without(0), shops: [shop] }, false);
    assert.ok(screen.getByText('Books'));
    assert.ok(!screen.queryByText('overview.start'));
    assert.ok(!screen.queryByText('overview.other'));
});

it('a store view with its theme’s own menu shows the catalogue in place of a preview', async () => {
    await draw({ views: without(1), shops: [{ ...shop, id: 2 }] });
    fireEvent.click(screen.getByRole('tab', { name: 'Deutsch' }));
    assert.ok(screen.getByText('overview.noHeader'));
    assert.ok(screen.getByText('Books'));
    assert.ok(!document.querySelector('iframe'));
});

it('a shop without a usable view displays a reason instead of a store action', async () => {
    await draw({ store: null, views: [], menu: null });
    assert.ok(screen.getByText('overview.noStore'));
    assert.ok(!screen.queryByText('overview.shop'));
});
