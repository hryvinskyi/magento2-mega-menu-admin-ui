/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */
/**
 * Where a menu stands, as its row says it: the state of a menu nobody is shown, of one whose first publication is
 * still to come, and of one that lost a header; what its checks found; a draft AI Models was asked for; and a store
 * view with Mega Menu switched off, in the side column, in the drawer "New menu" and before a delete.
 */
import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { drawMenus } from '../../test/menus-harness.tsx';
import { answered, mainMenu, menusData, next, note, spareMenu, URLS } from '../../test/menus-fixtures.ts';

afterEach(cleanup);

const disabled = { id: 1, name: 'English', theme: null, active: true, enabled: false, menu: { id: 1, name: 'Main menu' } };
const suggestions = 'https://admin.test/suggestions/index/';

const row = (name: string): HTMLElement => {
    const item = screen.getByText(name, { selector: '.mega-menu-menus__name' }).closest('li');
    assert.ok(item instanceof HTMLElement, `a row named ${name}`);
    return item;
};
const badges = (name: string): readonly string[] =>
    [...row(name).querySelectorAll('.hui-badge')].map((badge) => badge.textContent.replace(/ %.*$/, '')).slice(1);
const lines = (name: string, part: string): readonly string[] =>
    [...row(name).querySelectorAll(`.mega-menu-menus__${part}`)].map((line) => line.textContent);
const subtitle = (): string => document.querySelector('.hui-card__subtitle')?.textContent ?? '';

const hidden = (fields: Record<string, unknown> = {}): Record<string, unknown> => ({
    ...mainMenu(),
    status: 'notShown',
    line: { live: null, next: null, changed: { on: '17 Nov', by: 'anna' } },
    notes: [note('published', { date: '3 Nov' }), note('shown', { name: 'Summer menu', stores: ['English'] })],
    ...fields,
});

it('says a published menu no header shows is not shown, what is there instead, and does not count it as live', () => {
    const { missing } = drawMenus(menusData({ menus: [hidden()] }));

    assert.deepEqual(badges('Main menu'), ['menus.row.notShown', 'menus.row.changes.other 3']);
    assert.deepEqual(lines('Main menu', 'meta'), [
        'menus.note.published 3 Nov %2 %3 menus.note.shown.one 1 English Summer menu menus.note.changed 17 Nov anna %3',
    ]);
    assert.equal(subtitle(), 'menus.card.count.one 1 0 %3');
    assert.deepEqual([...missing], []);
});

it('says of a live menu that lost one of its headers what that header shows, beside what is live and what is next', () => {
    drawMenus(menusData({ menus: [{ ...mainMenu(), notes: [note('shown', { name: 'Summer menu', stores: ['Deutsch'] })] }] }));

    assert.ok(badges('Main menu').includes('menus.row.live'));
    assert.deepEqual(lines('Main menu', 'meta'), [
        'menus.note.shown.one 1 Deutsch Summer menu',
        'menus.line.regular 3 Nov %2 %3 · menus.line.takesOver Black Friday Fri 27 Nov 00:00 · menus.line.changed 17 Nov anna %3',
    ]);
    assert.equal(subtitle(), 'menus.card.count.one 1 1 %3');
});

it('says a menu whose first publication is still to come is scheduled, and when it comes', () => {
    drawMenus(menusData({ menus: [{
        ...spareMenu(),
        status: 'scheduled',
        line: { live: { code: 'never', name: '', date: '' }, next: next('first', '', 'Fri 27 Nov', '00:00'), changed: { on: '18 Nov', by: 'admin' } },
    }] }));

    assert.deepEqual(badges('Spare menu'), ['menus.row.scheduled']);
    assert.match(lines('Spare menu', 'meta').join(), /menus\.line\.first Fri 27 Nov 00:00/);
});

it('adds what is found once the drafts are written and measured to what the checks found, and says what is an estimate', async () => {
    const found = { count: 1, links: 1 };
    drawMenus(
        menusData({ menus: [
            { ...mainMenu(), checks: found },
            { ...spareMenu(), checks: found },
            { ...spareMenu(), id: 3, name: 'Third menu', checks: found },
        ] }),
        async () => new Map([[1, { count: 2, estimated: true }], [3, { count: 1, estimated: false }]]),
    );
    const hints = (name: string): readonly string[] =>
        [...row(name).querySelectorAll('.hui-badge[title]')].map((badge) => badge.getAttribute('title')?.replace(/ %.*$/, '') ?? '');
    assert.ok(badges('Main menu').includes('menus.row.links.one 1'));

    await waitFor(() => assert.ok(badges('Main menu').includes('menus.row.checks.other 3')));
    assert.ok(badges('Spare menu').includes('menus.row.links.one 1'), 'a draft with nothing more to look at adds nothing');
    assert.ok(badges('Third menu').includes('menus.row.checks.other 2'));
    assert.deepEqual(['Main menu', 'Third menu'].map(hints), [['bar.estimated'], []]);
});

it('measures the bars again once a menu joins the list, and not when one is renamed', async () => {
    let measured = 0;
    const { script } = drawMenus(menusData({ menus: [mainMenu()] }), async () => {
        measured += 1;
        return new Map();
    });
    const choose = (action: string): void => {
        fireEvent.click(within(row('Main menu')).getByRole('button', { name: /^menus\.row\.more/ }));
        fireEvent.click(screen.getByRole('menuitem', { name: new RegExp(`menus\\.row\\.${action}`) }));
    };
    choose('rename');
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'Header menu' } });
    fireEvent.click(screen.getByRole('button', { name: /^menus\.rename\.save/ }));
    script.answer(answered(menusData({ menus: [{ ...mainMenu(), code: 'renamed' }] })));
    await screen.findByText('renamed');
    assert.equal(measured, 1);

    choose('duplicate');
    script.answer(answered(menusData({ menus: [mainMenu(), spareMenu()] }), { id: 4 }));

    await screen.findByText('Spare menu', { selector: '.mega-menu-menus__name' });
    await waitFor(() => assert.equal(measured, 2));
});

it('says when the checks of a draft or its bar could not be read, and shows the row all the same', () => {
    drawMenus(menusData({ menus: [{ ...mainMenu(), checks: null, bar: null }] }));

    assert.ok(badges('Main menu').includes('menus.row.unchecked'));
    assert.deepEqual(lines('Main menu', 'bar'), ['menus.row.unreadBar %1 %2 %3']);
});

it('says in place of the bar that a menu is being drafted, and where the draft waits once it is ready', () => {
    const { unmount } = drawMenus(menusData({ ai: true, suggestions, menus: [{ ...spareMenu(), proposal: 'asked' }] }));
    assert.deepEqual(lines('Spare menu', 'bar'), ['menus.row.proposal.asked %1 %2 %3']);
    unmount();

    drawMenus(menusData({ ai: true, suggestions, menus: [{ ...spareMenu(), proposal: 'ready' }] }));

    const ready = within(row('Spare menu')).getByRole('link', { name: /^menus\.result\.review/ });
    assert.equal(ready.getAttribute('href'), suggestions + '?menu=4');
    assert.ok(within(row('Spare menu')).getByText(/^menus\.row\.proposal\.ready/));
});

it('offers to ask again for a draft that failed, only to an admin who may ask', async () => {
    const failed = { ...spareMenu(), proposal: 'failed' };
    const { unmount } = drawMenus(menusData({ ai: false, menus: [failed] }));
    assert.ok(within(row('Spare menu')).getByText(/^menus\.row\.proposal\.failed/));
    assert.equal(within(row('Spare menu')).queryAllByRole('button', { name: /^menus\.row\.proposal\.retry/ }).length, 0);
    unmount();

    const { script } = drawMenus(menusData({ ai: true, menus: [failed] }));
    fireEvent.click(within(row('Spare menu')).getByRole('button', { name: /^menus\.row\.proposal\.retry/ }));

    await waitFor(() => assert.equal(script.requests.length, 1));
    assert.deepEqual([script.requests[0]?.url, script.requests[0]?.body], [URLS.create, { retryId: 4 }]);
});

it('says a store view has Mega Menu switched off, in the side column and beside its box, where a menu waits for it', () => {
    const { missing } = drawMenus(menusData({ headers: [disabled], menus: [hidden({ notes: [note('off', { stores: ['English'] })] })] }));

    assert.ok(screen.getByText(/^menus\.headers\.disabled/));
    fireEvent.click(screen.getByRole('button', { name: /^menus\.action\.new/ }));
    const drawer = within(screen.getByRole('dialog'));
    assert.ok(drawer.getByText(/^menus\.create\.store\.disabled/));
    fireEvent.click(drawer.getByRole('checkbox', { name: 'English' }));
    assert.ok(drawer.getByText(/^menus\.create\.store\.reassign Main menu/));
    assert.deepEqual([...missing], []);
});

it('says a store view is disabled, in the side column, beside its box and under the menu placed there', () => {
    const shut = { ...disabled, active: false, enabled: true };
    const { missing } = drawMenus(menusData({ headers: [shut], menus: [hidden({ notes: [note('closed', { stores: ['English'] })] })] }));

    assert.ok(screen.getByText(/^menus\.headers\.closed/));
    assert.ok(screen.getByText(/^menus\.note\.closed\.one 1 English/));
    fireEvent.click(screen.getByRole('button', { name: /^menus\.action\.new/ }));
    assert.ok(within(screen.getByRole('dialog')).getByText(/^menus\.create\.store\.closed/));
    assert.deepEqual([...missing], []);
});

it('warns that deleting a menu of a switched-off store view leaves the theme in place, and offers its export', () => {
    drawMenus(menusData({ headers: [disabled], menus: [hidden({ notes: [note('off', { stores: ['English'] })] })] }));

    fireEvent.click(screen.getByRole('button', { name: /^menus\.row\.more Main menu/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^menus\.row\.delete/ }));

    assert.match(screen.getByRole('alert').textContent, /menus\.delete\.disabled English/);
    assert.ok(within(screen.getByRole('alert')).getByRole('button', { name: /^menus\.row\.export/ }));
});
