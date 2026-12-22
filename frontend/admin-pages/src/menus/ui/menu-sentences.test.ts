/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sentence the page says for each code of a moment of the "New menu" form and of a row, with the values that code
 * carries: what a fault of the form says, what a store view says about its header, the question before a delete, and
 * the result of each action. One row per code: each code was given its sentence on purpose.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { menusTranslator } from '../../test/menus-harness.tsx';
import type { StartingCategories } from '../domain/model.ts';
import type { NameFault, StoreNote } from '../domain/new-menu.ts';
import type { ActionResult, DeleteQuestion } from '../domain/row-actions.ts';
import { catalogueSeedLine, deleteLine, nameFaultLine, resultLine, storeNoteLine, storesFaultLine } from './menu-sentences.ts';

const words = menusTranslator();

describe('what a fault of the form says', () => {
    const rows: readonly (readonly [NameFault, string])[] = [
        [{ code: 'nameMissing' }, 'menus.fault.nameMissing %1 %2 %3'],
        [{ code: 'nameTooLong' }, 'menus.fault.nameTooLong %1 %2 %3'],
        [{ code: 'identifierTaken', identifier: 'main-menu' }, 'menus.fault.identifierTaken main-menu %2 %3'],
    ];
    for (const [fault, sentence] of rows) {
        it(`says ${fault.code} as ${sentence}`, () => {
            assert.equal(nameFaultLine(fault, words), sentence);
        });
    }

    it('says noStoreView as menus.fault.noStoreView', () => {
        assert.equal(storesFaultLine({ code: 'noStoreView' }, words), 'menus.fault.noStoreView %1 %2 %3');
    });
});

describe('what a store view says about its header', () => {
    const rows: readonly (readonly [StoreNote, string])[] = [
        [{ code: 'takesPlace', menu: 'Main menu' }, 'menus.create.store.takesPlace Main menu %2 %3'],
        [{ code: 'shows', menu: 'Main menu' }, 'menus.create.store.shows Main menu %2 %3'],
        [{ code: 'own' }, 'menus.create.store.own %1 %2 %3'],
        [{ code: 'theme', theme: 'Linen-based' }, 'menus.row.theme Linen-based %2 %3'],
        [{ code: 'none' }, ''],
    ];
    for (const [note, sentence] of rows) {
        it(`says ${note.code} as "${sentence}"`, () => {
            assert.equal(storeNoteLine(note, words), sentence);
        });
    }
});

describe('what a menu that follows the catalogue starts with', () => {
    const rows: readonly (readonly [StartingCategories | undefined, string])[] = [
        [{ id: 1, count: 6, leftOut: 0 }, words.tn('menus.create.categories', 6)],
        [{ id: 1, count: 1, leftOut: 6 }, `${words.tn('menus.create.following', 1)} ${words.tn('menus.create.leftOut', 6)}`],
        [{ id: 1, count: null, leftOut: null }, 'menus.create.seed.catalogue %1 %2 %3'],
        [undefined, 'menus.create.seed.catalogue %1 %2 %3'],
    ];
    for (const [starts, sentence] of rows) {
        it(`says "${sentence}"`, () => {
            assert.equal(catalogueSeedLine(starts, words), sentence);
        });
    }
});

describe('the question before a delete', () => {
    const rows: readonly (readonly [DeleteQuestion, string])[] = [
        [{ code: 'live', stores: ['English', 'Deutsch'] }, 'menus.delete.live English and Deutsch %2 %3'],
        [{ code: 'never' }, 'menus.delete.never %1 %2 %3'],
        [{ code: 'unplaced' }, 'menus.delete.unplaced %1 %2 %3'],
    ];
    for (const [question, sentence] of rows) {
        it(`says ${question.code} as ${sentence}`, () => {
            assert.equal(deleteLine(question, words), sentence);
        });
    }
});

describe('the result of an action', () => {
    const rows: readonly (readonly [ActionResult, string])[] = [
        [{ code: 'created', name: 'Winter menu' }, 'menus.result.created Winter menu %2 %3'],
        [{ code: 'copied', name: 'Main menu' }, 'menus.result.copied Main menu %2 %3'],
        [{ code: 'copiedDraft', name: 'Spare menu' }, 'menus.result.copiedDraft Spare menu %2 %3'],
        [{ code: 'renamed', name: 'Top menu', identifier: 'main-menu' }, 'menus.result.renamed Top menu main-menu %3'],
        [{ code: 'deleted', name: 'Spare menu' }, 'menus.result.deleted Spare menu %2 %3'],
        [{ code: 'deletedFrom', name: 'Main menu', stores: ['English'] }, 'menus.result.deletedFrom.one 1 Main menu English'],
        [{ code: 'deletedFrom', name: 'Main menu', stores: ['English', 'Deutsch'] }, 'menus.result.deletedFrom.other 2 Main menu English and Deutsch'],
        [{ code: 'exported', name: 'Main menu', file: 'main-menu-shop.json' }, 'menus.result.exported Main menu main-menu-shop.json %3'],
        [{ code: 'exportedAll', count: 4, file: 'mega-menu-shop.json' }, 'menus.result.exportedAll.other 4 mega-menu-shop.json %3'],
        [
            { code: 'imported', name: 'Main menu (imported)', versions: 3, links: 40 },
            'menus.result.imported Main menu (imported) menus.result.versions.other 3 %2 %3 menus.result.links.other 40 %2 %3',
        ],
        [
            { code: 'importedMany', names: ['Main menu (imported)', 'Footer links (imported)'] },
            'menus.result.importedMany Main menu (imported) and Footer links (imported) %2 %3',
        ],
    ];
    for (const [result, sentence] of rows) {
        it(`says ${result.code} as ${sentence}`, () => {
            assert.equal(resultLine(result, words), sentence);
        });
    }
});
