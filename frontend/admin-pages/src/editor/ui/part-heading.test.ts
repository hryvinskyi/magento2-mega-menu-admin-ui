/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** What the pane of a part calls it, where the tree calls it by something else or by nothing at all. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions } from '../../test/editor-fixtures.ts';
import { testPage } from '../../test/editor-harness.tsx';
import { linkedIn } from '../domain/linked-things.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import type { Part } from '../domain/tree.ts';
import { partBadge, partHeading, partMark } from './part-heading.ts';

const { t } = testPage().translator;
const descriptions = editorDescriptions();
const linked = linkedIn([{ storeId: 1, reference: { k: 'cat', id: 11 }, name: 'Bags', address: null, products: 92 }], [1]);
const screens = { code: 'shop', label: 'Shop', bars: [{ name: 'l', width: 1024 }], current: 'l' };

const part = (kind: string, values: StoredObject = {}): Part =>
    ({ id: 'p_' + kind, kind, values, children: [], listsChildren: false });
const heading = (of: Part): string => partHeading(t, descriptions, of, { linked, view: '*', screens });

describe('what the pane of a part is headed', () => {
    it('is the name the tree gives it', () => {
        assert.equal(heading(part('item', { link: { k: 'cat', id: 11 } })), 'Bags');
        assert.equal(heading(part('cats', { root: { k: 'cat', id: 11 } })), t('editor.tree.group.of', 'Bags'));
    });

    it('says an item has no title when nothing gives it one', () => {
        assert.equal(heading(part('item', { link: { k: 'none' } })), t('editor.form.untitled'));
    });

    it('is the width of a column, and what the group at the end of the bar is for', () => {
        assert.equal(heading(part('col', { w: 4 })), t('editor.form.column', 4));
        assert.equal(heading(part('cats', { root: { k: 'root' }, rest: true })), t('editor.form.restGroup'));
    });

    it('is the catalogue\'s top level for the only group of a new menu', () => {
        const group = part('cats', { root: { k: 'root' }, rest: true });

        assert.equal(
            partHeading(t, descriptions, group, { linked, view: '*', screens, bar: [group] }),
            t('editor.tree.group.top')
        );
    });
});

describe('the word beside the heading', () => {
    it('is a link for an item inside a submenu, and the kind for one in the bar and for every other part', () => {
        const inner = part('item', { link: { k: 'none' } });
        const block: Part = { ...part('cats', { root: { k: 'root' } }), id: 'block' };
        const bar: readonly Part[] = [{ ...part('item', { sub: 'drop' }), id: 'top', children: [inner, block], listsChildren: true }];
        const badge = (of: Part): string => partBadge(t, descriptions, bar, of);

        assert.deepEqual([inner, bar[0] ?? inner, block].map(badge), [t('editor.form.linkItem'), 'item', 'cats']);
    });
});

describe('what the preview says over the chosen part', () => {
    const cases: readonly (readonly [string, string, string])[] = [
        ['nothing over an item, which is framed where it stands', 'item', ''],
        ['nothing over a column', 'col', ''],
        ['that a category group follows the catalogue', 'cats', t('editor.mark.group')],
        ['what kind of block it is', 'banner', 'banner'],
        ['the code of a kind nobody described', 'of_a_module', 'of_a_module'],
    ];
    for (const [what, kind, says] of cases) {
        it(what, () => {
            assert.equal(partMark(t, descriptions, part(kind)), says);
        });
    }
});
