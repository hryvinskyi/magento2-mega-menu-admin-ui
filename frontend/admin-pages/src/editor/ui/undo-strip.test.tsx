/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** What the strip says a change took apart, and its way back. */
import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage, testPage } from '../../test/editor-harness.tsx';
import type { Conversion } from '../domain/conversion.ts';
import type { Part } from '../domain/tree.ts';
import { UndoStrip } from './UndoStrip.tsx';

afterEach(cleanup);

const { t, tn, list } = testPage().translator;
const block = (id: string, title: string): Part => ({ id, kind: 'links', values: { t: { '*': title } }, children: [], listsChildren: true });
const previous = treeOf(storedTree([]));

function draw(made: Conversion): string[] {
    const heard: string[] = [];
    drawInPage(
        <UndoStrip
            converted={{ previous, made }} descriptions={editorDescriptions()}
            onUndo={(tree) => void heard.push(tree === previous ? 'undo' : 'another tree')}
            onDismiss={() => void heard.push('dismiss')}
        />
    );

    return heard;
}

const names = (...titles: readonly string[]): string => list(titles.map((title) => t('editor.undo.name', title)));

it('names what the item can no longer hold, and puts back the menu as it was', () => {
    const heard = draw({ kind: 'takenOut', partId: 'it1', parts: [block('a', 'Shop by style')] });

    assert.ok(screen.getByText(tn('editor.undo.takenOut', 1, names('Shop by style'))));
    fireEvent.click(screen.getByRole('button', { name: t('editor.block.undo') }));
    assert.deepEqual(heard, ['undo']);
});

it('names the part that was deleted', () => {
    draw({ kind: 'deleted', part: block('a', 'Shop by style') });

    assert.ok(screen.getByText(t('editor.undo.deleted', 'Shop by style')));
});

it('names three and counts the rest, so that a full panel does not fill the strip', () => {
    draw({ kind: 'takenOut', partId: 'it1', parts: ['A', 'B', 'C', 'D', 'E'].map((title) => block(title, title)) });

    const named = list([...['A', 'B', 'C'].map((title) => t('editor.undo.name', title)), t('editor.undo.more', 2)]);
    assert.ok(screen.getByText(tn('editor.undo.takenOut', 5, named)));
});

for (const kind of ['links', 'items'] as const) {
    it(`says how many ${kind} the group is now`, () => {
        draw({ kind, count: 4 });

        assert.ok(screen.getByText(tn('editor.undo.' + kind, 4)));
    });
}
