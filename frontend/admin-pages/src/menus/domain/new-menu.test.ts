/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The "New menu" form: how it starts, what it finds wrong before anything is sent, what each store view says about
 * its header, and what is sent. The page's data is the fixture's, read as the page reads it: four menus, the main menu
 * in the header of English and Deutsch, Polski and Trade showing the theme's own.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseMenusData } from '../adapters/menus-data.ts';
import { footerLinks, mainMenu, menusData, noMenuData, winterMenu } from '../../test/menus-fixtures.ts';
import type { MenusData, StoreHeader } from './model.ts';
import { checkNewMenu, menusToCopy, newMenuRequest, startNewMenu, storeNote, type NewMenuFaults, type NewMenuForm } from './new-menu.ts';

const data: MenusData = parseMenusData(menusData(), '$');
const form = (fields: Partial<NewMenuForm>): NewMenuForm =>
    ({ name: 'Winter sale', place: 'header', stores: [3], seed: 'catalogue', copyOf: null, ...fields });

describe('a new menu as the form starts it', () => {
    it('starts from the recommended seed, in the header of no store view, and copies the first live menu if a copy is chosen', () => {
        assert.deepEqual(startNewMenu(data, 'New menu'), {
            name: 'New menu',
            place: 'header',
            stores: [],
            seed: 'catalogue',
            copyOf: 3,
        });
    });

    it('offers the live menus to copy before the ones that are not, each in the order of the list', () => {
        const mixed = parseMenusData(menusData({
            menus: [{ ...winterMenu(), name: 'A draft' }, footerLinks(), { ...mainMenu(), status: 'notShown' }],
        }), '$');

        assert.deepEqual(menusToCopy(mixed.menus).map((menu) => menu.id), [3, 2, 1]);
        assert.equal(startNewMenu(mixed, 'New menu').copyOf, 3);
    });

    it('has no menu to copy in a shop with none', () => {
        assert.equal(startNewMenu(parseMenusData(noMenuData(), '$'), 'New menu').copyOf, null);
    });
});

describe('what the form finds wrong before anything is sent', () => {
    const rows: readonly (readonly [string, NewMenuForm, NewMenuFaults])[] = [
        ['a name of nothing but spaces is missing', form({ name: '   ' }), { name: { code: 'nameMissing' }, stores: null }],
        [
            'a name whose identifier a menu has is taken, and the identifier is named',
            form({ name: 'Main  menu!' }),
            { name: { code: 'identifierTaken', identifier: 'main-menu' }, stores: null },
        ],
        ['a header menu with no store view ticked has no place', form({ stores: [] }), { name: null, stores: { code: 'noStoreView' } }],
        ['a menu put by hand needs no store view', form({ place: 'manual', stores: [] }), { name: null, stores: null }],
        ['a named header menu with a store view is fine', form({}), { name: null, stores: null }],
    ];
    for (const [rule, filled, faults] of rows) {
        it(rule, () => {
            assert.deepEqual(checkNewMenu(filled, data.menus), faults);
        });
    }
});

describe('what each store view says about its header', () => {
    const header = (menu: string | null, theme: string | null = 'Linen-based'): StoreHeader =>
        ({ id: 1, name: 'English', theme, active: true, enabled: true, menu: menu === null ? null : { id: 1, name: menu } });
    const rows: readonly (readonly [string, StoreHeader, NewMenuForm, ReturnType<typeof storeNote>])[] = [
        ['a disabled header without an assignment shows the theme', { ...header(null), enabled: false },
            form({ stores: [1] }), { code: 'disabled' }],
        ['a disabled store view shows its header to nobody', { ...header('Main menu'), active: false }, form({ stores: [] }), { code: 'closed' }],
        ['a disabled store view ticked: this menu still takes the header from the one that has it', { ...header('Main menu'), active: false },
            form({ stores: [1] }), { code: 'closedReassign', menu: 'Main menu' }],
        ['ticked, in a header that shows another menu: this one takes its place', header('Main menu'), form({ stores: [1] }), {
            code: 'takesPlace',
            menu: 'Main menu',
        }],
        ['not ticked, in a header that shows another menu: which one', header('Main menu'), form({ stores: [] }), {
            code: 'shows',
            menu: 'Main menu',
        }],
        ['in a header that shows the theme\'s own menu', header(null), form({ stores: [1] }), { code: 'own' }],
        ['for a menu put by hand, the header does not matter: the theme', header('Main menu'), form({ place: 'manual' }), {
            code: 'theme',
            theme: 'Linen-based',
        }],
        ['for a menu put by hand, a store view of no known theme says nothing', header(null, null), form({ place: 'manual' }), {
            code: 'none',
        }],
    ];
    for (const [rule, store, filled, note] of rows) {
        it(rule, () => {
            assert.deepEqual(storeNote(store, filled), note);
        });
    }
});

describe('what is sent', () => {
    it('sends the menu to copy only when it starts as a copy', () => {
        assert.deepEqual(
            newMenuRequest(form({ seed: 'copy', copyOf: 1, stores: [1, 3] })),
            { name: 'Winter sale', place: 'header', stores: [1, 3], seed: 'copy', copyOf: 1 },
        );
        assert.equal(newMenuRequest(form({ seed: 'catalogue', copyOf: 1 })).copyOf, null);
    });
});
