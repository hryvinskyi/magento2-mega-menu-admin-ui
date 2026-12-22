/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page drawn from the document the server prints, through its real components, and found the way a person
 * finds it: the list of menus with what each row says, the side column, a shop with no menu, and a list that could
 * not be loaded, read again with *Try again* while the skeleton stands in for it. The narrow page is a container query
 * of the stylesheet, which a document without layout cannot apply; the browser check covers it.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { READ_DEADLINE_MS, RequestError } from '@hryvinskyi/admin-ui';
import { drawMenus } from '../../test/menus-harness.tsx';
import { CONTENT_URL, menusData, noMenuData, unavailable } from '../../test/menus-fixtures.ts';

afterEach(cleanup);

const rowOf = (name: string): HTMLElement => {
    const item = screen.getByText(name, { selector: '.mega-menu-menus__name' }).closest('li');
    assert.ok(item instanceof HTMLElement, `a row named ${name}`);
    return item;
};

const rowNames = (): readonly string[] =>
    [...document.querySelectorAll('.mega-menu-menus__name')].map((name) => name.textContent);

const textOf = (row: HTMLElement, part: string): string => row.querySelector(`.mega-menu-menus__${part}`)?.textContent ?? '';

const panelOf = (title: RegExp): HTMLElement => {
    const panel = screen.getByRole('heading', { name: title }).closest('.hui-panel');
    assert.ok(panel instanceof HTMLElement, `a panel titled ${String(title)}`);
    return panel;
};

const subtitle = (): string => document.querySelector('.hui-card__subtitle')?.textContent ?? '';

describe('the list of menus', () => {
    it('draws a row for each menu of the document, in its order, under how many there are and how many are live', () => {
        const { errors, missing } = drawMenus(menusData());

        assert.ok(screen.getByRole('heading', { level: 1, name: 'Menus' }));
        assert.equal(subtitle(), 'menus.card.count.other 4 2 %3');
        assert.deepEqual(rowNames(), ['Footer links', 'Main menu', 'Spare menu', 'Winter menu']);
        assert.deepEqual([...missing], [], 'every phrase the page asked for is in its contract');
        assert.deepEqual(errors, []);
    });

    it('says of a menu live in the header what is live, how far its draft is ahead, where it is and what comes next', () => {
        drawMenus(menusData());
        const row = rowOf('Main menu');

        assert.ok(within(row).getByText('main-menu'));
        assert.ok(within(row).getByText('menus.row.live %1 %2 %3'));
        assert.ok(within(row).getByText('menus.row.changes.other 3 %2 %3'));
        assert.equal(within(row).queryByText(/^menus\.row\.draft/), null);
        assert.equal(textOf(row, 'where'), 'menus.row.header %1 %2 %3 · English and Deutsch · menus.row.theme Linen-based %2 %3');
        assert.equal(textOf(row, 'bar'), 'Bags · Accessories · Sale');
        assert.equal(
            textOf(row, 'meta'),
            'menus.line.regular 3 Nov %2 %3 · menus.line.takesOver Black Friday Fri 27 Nov 00:00 · menus.line.changed 17 Nov anna %3',
        );
    });

    it('says of a menu placed by a widget where it is, under each theme once, and its one change in the singular', () => {
        drawMenus(menusData());
        const row = rowOf('Footer links');

        assert.ok(within(row).getByText('menus.row.changes.one 1 %2 %3'));
        assert.equal(
            textOf(row, 'where'),
            'menus.row.manual %1 %2 %3 · English and Trade · menus.row.theme Linen-based and Slate-based %2 %3',
        );
        assert.equal(
            textOf(row, 'meta'),
            'menus.line.campaign Black Friday 27 Nov %3 · menus.line.back Tue 1 Dec 00:00 %3 · menus.line.changed 16 Nov olena %3',
        );
    });

    it('says of a draft that it is one, with no change counted, and where publishing will put it', () => {
        drawMenus(menusData());
        const row = rowOf('Winter menu');

        assert.ok(within(row).getByText('menus.row.draft %1 %2 %3'));
        assert.equal(within(row).queryByText(/^menus\.row\.live/), null);
        assert.equal(within(row).queryByText(/^menus\.row\.changes/), null);
        assert.equal(textOf(row, 'where'), 'menus.row.header %1 %2 %3 · Polski · menus.row.theme Slate-based %2 %3');
        assert.equal(
            textOf(row, 'meta'),
            'menus.line.never %1 %2 %3 · menus.line.willTakeOver Polski %2 %3 · menus.line.changed 18 Nov admin %3',
        );
    });

    it('says of a menu placed nowhere that it has no store view and no theme, and that its bar is empty', () => {
        drawMenus(menusData());
        const row = rowOf('Spare menu');

        assert.equal(textOf(row, 'where'), 'menus.row.header %1 %2 %3 · menus.row.noStoreView %1 %2 %3');
        assert.equal(textOf(row, 'bar'), 'menus.row.emptyBar %1 %2 %3');
        assert.equal(
            textOf(row, 'meta'),
            'menus.line.never %1 %2 %3 · menus.line.notPlaced %1 %2 %3 · menus.line.changed 18 Nov admin %3',
        );
    });
});

describe('the side column', () => {
    it('names the menu each store view shows in its header, or the theme\'s own, and the switch coming up', () => {
        drawMenus(menusData());
        const views = panelOf(/^menus\.headers\.title/);
        const english = within(views).getByText('English').closest('li');
        const polski = within(views).getByText('Polski').closest('li');
        const trade = within(views).getByText('Trade').closest('li');
        assert.ok(english instanceof HTMLElement && polski instanceof HTMLElement && trade instanceof HTMLElement);

        assert.ok(within(english).getByText('Main menu'));
        assert.ok(within(english).getByText('menus.row.theme Linen-based %2 %3'));
        assert.ok(within(polski).getByText('menus.headers.own %1 %2 %3'));
        assert.equal(within(trade).queryByText(/^menus\.row\.theme/), null, 'a store view of no known theme names none');
        assert.ok(within(views).getByText('menus.headers.note %1 %2 %3'));

        const coming = panelOf(/^menus\.upcoming\.title/);
        assert.ok(within(coming).getByText('Fri 27 Nov'));
        assert.ok(within(coming).getByText('menus.upcoming.takesOver Black Friday Main menu 00:00'));
        assert.equal(within(coming).queryByText(/^menus\.upcoming\.nothing/), null);

        assert.ok(within(panelOf(/^menus\.transfer\.title/)).getByText('menus.transfer.text %1 %2 %3'));
    });
});

describe('a shop with no menu', () => {
    it('says there is no menu yet, that the theme\'s own menu shows everywhere, and that nothing is scheduled', () => {
        const { errors } = drawMenus(noMenuData());

        assert.equal(subtitle(), 'menus.card.none %1 %2 %3');
        assert.ok(screen.getByText('menus.empty.title %1 %2 %3'));
        assert.ok(screen.getByText('menus.empty.text %1 %2 %3'));
        assert.deepEqual(rowNames(), []);
        assert.equal(within(panelOf(/^menus\.headers\.title/)).getAllByText('menus.headers.own %1 %2 %3').length, 4);
        assert.ok(within(panelOf(/^menus\.upcoming\.title/)).getByText('menus.upcoming.nothing %1 %2 %3'));
        assert.deepEqual(errors, []);
    });
});

describe('a list that could not be loaded', () => {
    it('says so, reads the menus again with Try again while a skeleton stands in, then shows them', async () => {
        const { script, errors } = drawMenus(unavailable());

        const failed = screen.getByRole('alert');
        assert.ok(within(failed).getByText('menus.failed.title %1 %2 %3'));
        assert.ok(within(failed).getByText('menus.failed.text %1 %2 %3'));
        assert.equal(subtitle(), 'menus.card.unavailable %1 %2 %3');
        assert.deepEqual(rowNames(), []);
        assert.equal(errors.length, 1, 'why the printed menus could not be read is logged');
        const views = panelOf(/^menus\.headers\.title/);
        assert.ok(within(views).getByText('Trade'), 'the store views are named while their menus are unknown');
        assert.equal(within(views).queryByText(/^menus\.headers\.own/), null);
        const themes = (): number => within(panelOf(/^menus\.headers\.title/)).getAllByText(/^menus\.row\.theme/).length;
        assert.equal(themes(), 3, 'each store view of a known theme names it');
        const allVersions = (): string | null => within(panelOf(/^menus\.upcoming\.title/))
            .getByRole('link', { name: /^menus\.upcoming\.all/ }).getAttribute('href');
        assert.equal(allVersions(), 'https://admin.test/admin/hryvinskyi_mega_menu/versions/index/');

        fireEvent.click(within(failed).getByRole('button', { name: 'Try again' }));

        await waitFor(() => assert.ok(document.querySelector('[aria-busy="true"]')));
        assert.equal(document.querySelector('[aria-busy="true"]')?.getAttribute('aria-label'), 'menus.loading %1 %2 %3');
        assert.equal(subtitle(), 'menus.card.loading %1 %2 %3');
        assert.equal(themes(), 3);
        assert.equal(allVersions(), 'https://admin.test/admin/hryvinskyi_mega_menu/versions/index/');
        assert.equal(screen.queryByRole('alert'), null);
        assert.deepEqual(script.requests, [{ method: 'get', url: CONTENT_URL, body: undefined, timeoutMs: READ_DEADLINE_MS }]);

        script.answer(menusData());

        await waitFor(() => assert.deepEqual(rowNames(), ['Footer links', 'Main menu', 'Spare menu', 'Winter menu']));
        assert.equal(document.querySelector('[aria-busy="true"]'), null);
    });

    it('offers no Try again when the admin\'s session ended, and says so in the kit\'s words', async () => {
        const { script } = drawMenus(menusData({ menus: 'none' }));

        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        await waitFor(() => assert.equal(script.requests.length, 1));
        script.refuse(new RequestError('expired'));

        await waitFor(() => assert.ok(within(screen.getByRole('alert')).getByText('kit.failure.expired')));
        assert.equal(screen.queryByRole('button', { name: 'Try again' }), null);
    });
});
