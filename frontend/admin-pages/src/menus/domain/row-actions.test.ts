/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Which sentence a row's moment calls for: the question before a menu is deleted, whether a typed name is worth
 * sending as a rename, and the result each action reports.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseMenusData } from '../adapters/menus-data.ts';
import { footerLinks, headers, mainMenu, menuRow, menusData, served, spareMenu, winterMenu } from '../../test/menus-fixtures.ts';
import type { MenuRow } from './model.ts';
import { copiedResult, deletedResult, deleteQuestion, renameCheck } from './row-actions.ts';

const dataOf = (fields: Record<string, unknown>, storeHeaders: Record<string, unknown>[] = headers()) =>
    parseMenusData(menusData({ menus: [fields], headers: storeHeaders }), '$');

const rowOf = (fields: Record<string, unknown>): MenuRow => {
    const row = dataOf(fields).menus[0];
    assert.ok(row !== undefined);
    return row;
};

/** The question a row's delete asks, with the store views' headers the document gives (the fixtures' unless told). */
const questionOf = (fields: Record<string, unknown>, storeHeaders?: Record<string, unknown>[]): ReturnType<typeof deleteQuestion> => {
    const data = dataOf(fields, storeHeaders);
    const row = data.menus[0];
    assert.ok(row !== undefined);
    return deleteQuestion(row, data.headers);
};

const headerShowing = (id: number, name: string, menu: { id: number; name: string } | null): Record<string, unknown> =>
    ({ id, name, theme: null, active: true, enabled: true, menu });

describe('the question before a menu is deleted', () => {
    it('excludes disabled assignments from the store views returning to the theme', () => {
        const mixed = headers().map((header) => ({ ...header, enabled: header['id'] !== 2 }));
        assert.deepEqual(questionOf(mainMenu(), mixed), { code: 'live', stores: ['English'] });
    });

    it('leaves out a disabled store view, whose header nobody sees', () => {
        const shut = headers().map((header) => ({ ...header, active: header['id'] !== 1 }));
        assert.deepEqual(questionOf(mainMenu(), shut), { code: 'live', stores: ['Deutsch'] });
    });

    it('names every store view whose header shows the menu', () => {
        assert.deepEqual(questionOf(mainMenu()), { code: 'live', stores: ['English', 'Deutsch'] });
    });

    it('names only the store views whose header still shows it, when another menu took one of its headers', () => {
        const storeHeaders = [
            headerShowing(1, 'English', { id: 1, name: 'Main menu' }),
            headerShowing(2, 'Deutsch', { id: 7, name: 'Another menu' }),
        ];
        assert.deepEqual(questionOf(mainMenu(), storeHeaders), { code: 'live', stores: ['English'] });
    });

    it('says a live menu that holds no header changes nothing, whatever store views it is placed in', () => {
        const placedByHand = menuRow({ id: 5, status: 'live', place: { code: 'manual', stores: [served(1, 'Default Store View', null)] } });
        const storeHeaders = [headerShowing(1, 'Default Store View', { id: 7, name: 'Another menu' }), headerShowing(2, 'Deutsch', null)];
        assert.deepEqual(questionOf(placedByHand, storeHeaders), { code: 'unplaced' });
    });

    it('says a menu never published changes nothing', () => {
        assert.deepEqual(questionOf(winterMenu()), { code: 'never' });
    });
});

describe('a name typed in place of a menu\'s name', () => {
    const main = rowOf(mainMenu());
    it('is sent trimmed when it differs', () => {
        assert.deepEqual(renameCheck(main, '  Top menu '), { code: 'send', name: 'Top menu' });
    });

    it('is not sent when it is the name the menu has, spaces aside', () => {
        assert.deepEqual(renameCheck(main, ' Main menu  '), { code: 'same' });
    });

    it('is missing when it is nothing but spaces', () => {
        assert.deepEqual(renameCheck(main, '  '), { code: 'fault', fault: { code: 'nameMissing' } });
    });
});

describe('what an action reports', () => {
    it('reports a copy of a published menu, shown or not, as a copy of its live version, and of a draft as a copy', () => {
        assert.deepEqual(copiedResult(rowOf(footerLinks())), { code: 'copied', name: 'Footer links' });
        assert.deepEqual(copiedResult(rowOf({ ...footerLinks(), status: 'notShown' })), { code: 'copied', name: 'Footer links' });
        assert.deepEqual(copiedResult(rowOf(spareMenu())), { code: 'copiedDraft', name: 'Spare menu' });
    });

    it('names the store views that went back to the theme\'s menu, when there are any', () => {
        const main = rowOf(menuRow({ name: 'Main menu', status: 'live', place: { code: 'header', stores: [served(1, 'English', null)] } }));
        assert.deepEqual(deletedResult(main, ['English']), { code: 'deletedFrom', name: 'Main menu', stores: ['English'] });
        assert.deepEqual(deletedResult(main, []), { code: 'deleted', name: 'Main menu' });
    });
});
