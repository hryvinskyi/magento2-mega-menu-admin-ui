/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a person does on the Menus page, drawn from the document the server prints through the real components and
 * found the way a person finds it: the drawer "New menu" from the header and from the empty list, a row's menu with
 * renaming and deleting in the row, the result on the page's message strip, the keyboard, and what an admin who may
 * not change menus is not offered.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { drawMenus } from '../../test/menus-harness.tsx';
import { answered, mainMenu, menuRow, menusData, noMenuData, URLS, withMenu } from '../../test/menus-fixtures.ts';

afterEach(cleanup);

const NEW_MENU = 'menus.action.new %1 %2 %3';
const EDITOR = 'https://admin.test/admin/hryvinskyi_mega_menu/editor/index/key/e1/';
const IMPORT = 'menus.action.import %1 %2 %3';

const dialog = (): HTMLElement => screen.getByRole('dialog');

const storeRow = (name: string): HTMLElement => {
    const row = within(dialog()).getByRole('checkbox', { name }).closest('li');
    assert.ok(row instanceof HTMLElement, `a store view named ${name}`);
    return row;
};

const rowOf = (name: string): HTMLElement => {
    const item = screen.getByText(name, { selector: '.mega-menu-menus__name' }).closest('li');
    assert.ok(item instanceof HTMLElement, `a row named ${name}`);
    return item;
};

const nameInput = (): HTMLInputElement => {
    const input = within(dialog()).getByLabelText('menus.create.name %1 %2 %3');
    assert.ok(input instanceof HTMLInputElement);
    return input;
};

describe('the drawer "New menu"', () => {
    it('takes the focus, shows the identifier, what each header shows, what it starts from, and gives the focus back', async () => {
        const { errors, missing } = drawMenus(menusData());
        const opener = screen.getByRole('button', { name: NEW_MENU });

        opener.focus();
        fireEvent.click(opener);

        assert.ok(dialog().contains(document.activeElement), 'the drawer has the focus');
        assert.ok(within(dialog()).getByRole('heading', { name: 'menus.create.title %1 %2 %3' }));
        fireEvent.input(nameInput(), { target: { value: 'Winter sale' } });
        assert.ok(within(dialog()).getByText('menus.create.nameHelp winter-sale %2 %3'));

        assert.ok(within(storeRow('English')).getByText('menus.create.store.shows Main menu %2 %3'));
        assert.ok(within(storeRow('Polski')).getByText('menus.create.store.own %1 %2 %3'));
        fireEvent.click(within(dialog()).getByRole('checkbox', { name: 'English' }));
        assert.ok(within(storeRow('English')).getByText('menus.create.store.takesPlace Main menu %2 %3'));

        const starts = within(dialog()).getByRole('radiogroup', { name: 'menus.create.start %1 %2 %3' });
        assert.deepEqual(
            within(starts).getAllByRole('radio').map((radio) => radio instanceof HTMLInputElement && radio.checked),
            [true, false, false],
            'the recommended seed is chosen',
        );
        assert.ok(within(starts).getByText('menus.create.recommended %1 %2 %3'));
        assert.equal(within(dialog()).queryByRole('combobox'), null, 'no menu to copy is asked for until a copy is chosen');
        fireEvent.click(within(starts).getByRole('radio', { name: /^A copy of a menu/ }));
        assert.ok(within(dialog()).getByRole('combobox', { name: 'menus.create.copyOf %1 %2 %3' }));

        assert.ok(within(dialog()).getByRole('button', { name: 'menus.create.submit %1 %2 %3' }), 'Create, with no editor to open');

        fireEvent.keyDown(dialog(), { key: 'Escape' });

        assert.equal(screen.queryByRole('dialog'), null);
        await waitFor(() => assert.ok(document.activeElement === screen.getByRole('button', { name: NEW_MENU }), 'the focus is back on New menu'));
        assert.deepEqual([...missing], [], 'every phrase the page asked for is in its contract');
        assert.deepEqual(errors, []);
    });

    it('offers "Create and open" when the page has an editor, and goes to the new menu\'s editor once it is created', async () => {
        const { script, opened } = drawMenus(menusData({ editor: EDITOR }));
        fireEvent.click(screen.getByRole('button', { name: NEW_MENU }));
        fireEvent.input(nameInput(), { target: { value: 'Winter sale' } });
        fireEvent.click(within(dialog()).getByRole('checkbox', { name: 'Polski' }));
        assert.equal(within(dialog()).queryByRole('button', { name: 'menus.create.submit %1 %2 %3' }), null);

        fireEvent.click(within(dialog()).getByRole('button', { name: 'menus.create.submitOpen %1 %2 %3' }));
        await waitFor(() => assert.equal(script.requests.length, 1));
        script.answer(answered(withMenu(menusData({ editor: EDITOR }), menuRow({ id: 7, name: 'Winter sale', code: 'winter-sale' })), { id: 7 }));

        await waitFor(() => assert.deepEqual(opened, [`${EDITOR}?id=7`]));
    });

    it('ties a fault to its field and sends nothing while there is one', () => {
        const { script } = drawMenus(menusData());
        fireEvent.click(screen.getByRole('button', { name: NEW_MENU }));

        fireEvent.input(nameInput(), { target: { value: '' } });
        fireEvent.click(within(dialog()).getByRole('button', { name: 'menus.create.submit %1 %2 %3' }));

        const fault = within(dialog()).getByText('menus.fault.nameMissing %1 %2 %3');
        assert.equal(nameInput().getAttribute('aria-invalid'), 'true');
        assert.ok(nameInput().getAttribute('aria-describedby')?.split(' ').includes(fault.id));
        const storesFault = within(dialog()).getByText('menus.fault.noStoreView %1 %2 %3');
        const english = within(dialog()).getByRole('checkbox', { name: 'English' });
        assert.ok(english.getAttribute('aria-describedby')?.split(' ').includes(storesFault.id));
        assert.deepEqual(script.requests, []);
    });

    it('puts the created menu in the list and says so on the page\'s message strip', async () => {
        const { script } = drawMenus(menusData());
        fireEvent.click(screen.getByRole('button', { name: NEW_MENU }));
        fireEvent.input(nameInput(), { target: { value: 'Winter sale' } });
        fireEvent.click(within(dialog()).getByRole('checkbox', { name: 'Polski' }));

        fireEvent.click(within(dialog()).getByRole('button', { name: 'menus.create.submit %1 %2 %3' }));
        await waitFor(() => assert.equal(script.requests.length, 1));
        assert.equal(script.requests[0]?.url, URLS.create);
        script.answer(answered(withMenu(menusData(), menuRow({ id: 7, name: 'Winter sale', code: 'winter-sale' })), { id: 7 }));

        await waitFor(() => assert.ok(rowOf('Winter sale')));
        assert.equal(screen.queryByRole('dialog'), null);
        assert.ok(within(screen.getByRole('status')).getByText('menus.result.created Winter sale %2 %3'));
    });

    it('opens from "Start from the catalogue" of a shop with no menu, with the catalogue chosen', () => {
        drawMenus(noMenuData());

        fireEvent.click(screen.getByRole('button', { name: 'menus.empty.catalogue %1 %2 %3' }));

        const catalogue = within(dialog()).getByRole('radio', { name: /^The catalogue/ });
        assert.ok(catalogue instanceof HTMLInputElement && catalogue.checked);
    });

    it('cannot be opened, nor can Import, while the list is loading or could not be loaded', async () => {
        const { script } = drawMenus(menusData({ menus: 'none' }));
        const disabled = (name: string): boolean => screen.getByRole('button', { name }).hasAttribute('disabled');
        assert.deepEqual([disabled(NEW_MENU), disabled(IMPORT)], [true, true]);

        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        await waitFor(() => assert.ok(document.querySelector('[aria-busy="true"]')));
        assert.deepEqual([disabled(NEW_MENU), disabled(IMPORT)], [true, true]);
        script.answer(menusData());

        await waitFor(() => assert.deepEqual([disabled(NEW_MENU), disabled(IMPORT)], [false, false]));
    });
});

describe('a row of the list', () => {
    const more = (name: string): HTMLElement => within(rowOf(name)).getByRole('button', { name: `menus.row.more ${name} %2 %3` });
    const words = (name: string): Element => {
        const found = rowOf(name).querySelector('.mega-menu-menus__words');
        assert.ok(found, `the words of the row named ${name}`);
        return found;
    };

    it('opens the editor of its menu when it is pressed, and its name is a link to the same address', () => {
        const { opened } = drawMenus(menusData({ editor: EDITOR }));

        fireEvent.click(words('Main menu'));
        fireEvent.click(words('Spare menu'));

        assert.deepEqual(opened, [`${EDITOR}?id=1`, `${EDITOR}?id=4`]);
        const name = screen.getByText('Main menu', { selector: '.mega-menu-menus__name' });
        assert.equal(name.getAttribute('href'), `${EDITOR}?id=1`);
    });

    it('opens the editor for an admin who may not change menus, who has no menu of actions in the row', () => {
        const { opened } = drawMenus(menusData({ editor: EDITOR, may: { change: false } }));

        fireEvent.click(words('Main menu'));

        assert.deepEqual(opened, [`${EDITOR}?id=1`]);
        assert.equal(within(rowOf('Main menu')).queryByRole('button', { name: /menus\.row\.more/ }), null);
    });

    it('does not open the editor when the row\'s menu is opened or one of its actions is chosen', () => {
        const { opened } = drawMenus(menusData({ editor: EDITOR }));

        fireEvent.click(more('Main menu'));
        fireEvent.click(within(rowOf('Main menu')).getByRole('menu'));
        fireEvent.click(within(rowOf('Main menu')).getByRole('menuitem', { name: /menus\.row\.rename/ }));

        assert.ok(within(rowOf('Main menu')).getByLabelText('menus.rename.name %1 %2 %3'), 'the action ran');
        assert.deepEqual(opened, []);
    });

    it('opens nothing, and does not link its name, while the page has no editor', () => {
        const { opened } = drawMenus(menusData());

        fireEvent.click(words('Main menu'));

        assert.deepEqual(opened, []);
        const name = screen.getByText('Main menu', { selector: '.mega-menu-menus__name' });
        assert.equal(name.closest('a'), null);
    });
});

describe('a row\'s actions', () => {
    const more = (name: string): HTMLElement => within(rowOf(name)).getByRole('button', { name: `menus.row.more ${name} %2 %3` });

    it('offers Duplicate, Rename, Export and Delete, and asks in the row before a live menu is deleted', () => {
        const { script } = drawMenus(menusData());

        fireEvent.click(more('Main menu'));
        const menu = within(rowOf('Main menu')).getByRole('menu');
        assert.deepEqual(within(menu).getAllByRole('menuitem').map((item) => item.textContent), [
            'menus.row.duplicate %1 %2 %3',
            'menus.row.rename %1 %2 %3',
            'menus.row.export %1 %2 %3',
            'menus.row.delete %1 %2 %3',
        ]);
        fireEvent.click(within(menu).getByRole('menuitem', { name: /menus\.row\.delete/ }));

        const question = within(rowOf('Main menu')).getByRole('alert');
        assert.ok(within(question).getByText('menus.delete.live English and Deutsch %2 %3'));
        assert.ok(within(question).getByRole('button', { name: 'menus.delete.confirm %1 %2 %3' }));
        fireEvent.click(within(question).getByRole('button', { name: 'menus.delete.keep %1 %2 %3' }));

        assert.equal(within(rowOf('Main menu')).queryByRole('alert'), null);
        assert.deepEqual(script.requests, []);
    });

    it('renames in the row, and Escape leaves the rename with the focus back on the row\'s menu', async () => {
        drawMenus(menusData());

        fireEvent.click(more('Main menu'));
        fireEvent.click(within(rowOf('Main menu')).getByRole('menuitem', { name: /menus\.row\.rename/ }));

        const input = within(rowOf('Main menu')).getByLabelText('menus.rename.name %1 %2 %3');
        assert.ok(input instanceof HTMLInputElement);
        await waitFor(() => assert.ok(document.activeElement === input, 'the name has the focus'));
        assert.equal(input.value, 'Main menu');
        const save = within(rowOf('Main menu')).getByRole('button', { name: 'menus.rename.save %1 %2 %3' });
        assert.equal(save.hasAttribute('disabled'), true, 'the name it has is not offered as a rename');

        fireEvent.keyDown(input, { key: 'Escape' });

        assert.equal(within(rowOf('Main menu')).queryByRole('textbox'), null);
        await waitFor(() => assert.ok(document.activeElement === more('Main menu'), 'the focus is back on the row\'s menu'));
    });
});

describe('an admin who may not change menus', () => {
    /** What the page offers to change menus, drawn for an admin who may or may not change them. */
    const offered = (data: Record<string, unknown>): readonly string[] => {
        const drawn = drawMenus(data);
        const names = screen.queryAllByRole('button')
            .map((button) => button.getAttribute('aria-label') ?? button.textContent)
            .filter((name) => /^menus\.(action\.new|action\.import|transfer\.exportAll|row\.more|empty\.catalogue|empty\.other)/.test(name));
        drawn.unmount();
        return names;
    };

    it('is offered no Import, no New menu, no row\'s menu and no Export all, where an admin who may is offered each', () => {
        assert.deepEqual(offered(menusData({ menus: [mainMenu()] })), [
            'menus.action.import %1 %2 %3',
            NEW_MENU,
            'menus.row.more Main menu %2 %3',
            'menus.transfer.exportAll %1 %2 %3',
        ]);
        assert.deepEqual(offered(menusData({ menus: [mainMenu()], may: { change: false } })), []);
    });

    it('is offered no way to start in a shop with no menu, where an admin who may is offered two', () => {
        assert.deepEqual(offered(noMenuData()), [
            'menus.action.import %1 %2 %3',
            NEW_MENU,
            'menus.empty.catalogue %1 %2 %3',
            'menus.empty.other %1 %2 %3',
            'menus.transfer.exportAll %1 %2 %3',
        ]);
        assert.deepEqual(offered(menusData({ menus: [], may: { change: false } })), []);
    });

    it('is offered in a row only what that menu allows, and its export', () => {
        drawMenus(menusData({ menus: [{ ...mainMenu(), may: { rename: false, duplicate: true, delete: false } }] }));

        fireEvent.click(within(rowOf('Main menu')).getByRole('button', { name: 'menus.row.more Main menu %2 %3' }));

        assert.deepEqual(
            within(rowOf('Main menu')).getAllByRole('menuitem').map((item) => item.textContent),
            ['menus.row.duplicate %1 %2 %3', 'menus.row.export %1 %2 %3'],
        );
    });
});
