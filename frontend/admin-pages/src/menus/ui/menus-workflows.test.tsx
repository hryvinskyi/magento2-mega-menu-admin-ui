/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */
import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { drawMenus } from '../../test/menus-harness.tsx';
import { answered, mainMenu, menusData, menuRow, noMenuData, URLS, withMenu } from '../../test/menus-fixtures.ts';

afterEach(cleanup);

const editor = 'https://admin.test/editor/index/';
const versions = 'https://admin.test/versions/index/';
const suggestions = 'https://admin.test/suggestions/index/';
const more = (): void => void fireEvent.click(screen.getByRole('button', { name: /^menus\.row\.more Main menu/ }));
const create = (): void => void fireEvent.click(screen.getByRole('button', { name: /^menus\.action\.new/ }));

it('links Edit and Versions to the same menu and All versions to the unfiltered page', () => {
    const { opened } = drawMenus(menusData({ editor, versions }));
    const row = screen.getByText('main-menu').closest('li');
    assert.ok(row);
    assert.equal(within(row).getByRole('link', { name: /^menus\.row\.edit/ }).getAttribute('href'), editor + '?id=1');
    assert.equal(screen.getByRole('link', { name: /^menus\.upcoming\.all/ }).getAttribute('href'), versions);
    more();
    const first = screen.getAllByRole('menuitem')[0];
    assert.ok(first && first.textContent.startsWith('menus.row.versions'));
    fireEvent.click(first);
    assert.deepEqual(opened, [versions + '?menu=1']);
});

it('offers only Versions in a read-only row with a versions address', () => {
    const { opened } = drawMenus(menusData({ versions, may: { change: false } }));
    more();
    assert.equal(screen.getAllByRole('menuitem').length, 1);
    fireEvent.click(screen.getByRole('menuitem', { name: /^menus\.row\.versions/ }));
    assert.deepEqual(opened, [versions + '?menu=1']);
});

it('keeps the live deletion question open after exporting that menu', async () => {
    const { saved, script } = drawMenus(menusData());
    more();
    fireEvent.click(screen.getByRole('menuitem', { name: /^menus\.row\.delete/ }));
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: /^menus\.row\.export/ }));
    await waitFor(() => assert.equal(saved[0]?.[0], '1-shop-test.json'));
    assert.ok(screen.getByRole('button', { name: /^menus\.delete\.keep/ }));
    assert.equal(script.requests.length, 0);
});

it('shows how many checks of the draft are to be looked at, and nothing when there are none', () => {
    const { unmount } = drawMenus(menusData({ menus: [{ ...mainMenu(), checks: { count: 2, links: 1 } }] }));
    assert.ok(screen.getByText(/^menus\.row\.checks\.other 2/));
    unmount();

    drawMenus(menusData({ menus: [mainMenu()] }));
    assert.equal(screen.queryAllByText(/^menus\.row\.(checks|links|unchecked)/).length, 0);
});

it('opens the requested creation drawer once and updates the category count even when the chosen view has zero', () => {
    const viewer = drawMenus(menusData({ create: true, may: { change: false } }));
    assert.ok(!screen.queryByRole('dialog') && viewer.script.requests.length === 0);
    viewer.unmount();
    drawMenus(menusData({ create: true }));
    const drawer = within(screen.getByRole('dialog'));
    assert.ok(drawer.getByText(/^menus\.create\.categories\.other 6/));
    fireEvent.click(drawer.getByRole('checkbox', { name: 'Polski' }));
    assert.ok(drawer.getByText(/^menus\.create\.categories\.other 0/));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    assert.ok(!screen.queryByRole('dialog'));
});

it('disables the AI starter when unavailable and describes a copy of an unpublished draft', () => {
    drawMenus(menusData());
    create();
    const ai = screen.getByRole('radio', { name: /^menus\.create\.ai / });
    assert.ok(ai instanceof HTMLInputElement && ai.disabled);
    fireEvent.click(screen.getByRole('radio', { name: /^menus\.create\.copy / }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '4' } });
    assert.ok(screen.getByText(/^menus\.create\.seed\.draft/));
});

it('creates the first catalogue menu for the default store in one press and opens its editor', async () => {
    const data = { ...noMenuData(), editor, defaultStoreId: 3 };
    const { script, opened } = drawMenus(data);
    fireEvent.click(screen.getByRole('button', { name: /^menus\.empty\.catalogue/ }));
    await waitFor(() => assert.equal(script.requests.length, 1));
    assert.deepEqual(script.requests[0]?.body, {
        name: 'menus.create.firstName %1 %2 %3', seed: 'catalogue', stores: [3], place: 'header', copyOf: null,
    });
    script.answer(answered(withMenu(data, menuRow({ id: 8 })), { id: 8 }));
    await waitFor(() => assert.deepEqual(opened, [editor + '?id=8']));
});

it('retries only generation for the saved catalogue draft and links its pending review without opening the editor', async () => {
    const data = menusData({ ai: true, editor, suggestions });
    const { script, opened, missing } = drawMenus(data);
    create();
    fireEvent.click(screen.getByRole('checkbox', { name: 'English' }));
    fireEvent.click(screen.getByRole('radio', { name: /^menus\.create\.ai / }));
    assert.ok(screen.getByText(/^menus\.create\.disclosure/));
    fireEvent.click(screen.getByRole('button', { name: /^menus\.create\.ask/ }));
    await waitFor(() => assert.equal(script.requests.length, 1));
    assert.deepEqual(script.requests[0]?.body, {
        name: 'menus.create.firstName %1 %2 %3', seed: 'ai', stores: [1], place: 'header', copyOf: null,
    });
    const fresh = withMenu(data, menuRow({ id: 7, name: 'Summer' }));
    script.answer(answered(fresh, { id: 7, queued: false }));
    const retry = await screen.findByRole('button', { name: /^menus\.create\.retry/ });
    assert.ok(screen.getByText(/^menus\.create\.saved Summer/));
    fireEvent.click(retry);
    await waitFor(() => assert.equal(script.requests.length, 2));
    assert.equal(script.requests[1]?.url, URLS.create);
    assert.deepEqual(script.requests[1]?.body, { retryId: 7 });
    script.answer(answered(fresh, { id: 7, queued: true }));
    await waitFor(() => assert.ok(screen.getByText(/^menus\.result\.queued Summer/)));
    assert.equal(screen.getByRole('link', { name: /^menus\.result\.review/ }).getAttribute('href'), suggestions + '?menu=7');
    assert.deepEqual(opened, []);
    assert.deepEqual([...missing], []);
});
