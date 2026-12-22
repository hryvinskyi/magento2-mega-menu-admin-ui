/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { cleanup, screen } from '@testing-library/preact';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage, testPage } from '../../test/editor-harness.tsx';
import { locate } from '../domain/tree.ts';
import { PartPaneHead } from './PartPaneHead.tsx';
import { TitleViewContext } from './title-view.ts';

afterEach(cleanup);

const { parts } = treeOf(storedTree([{
    id: 'bags', k: 'item', t: { '*': 'Bags', de: 'Taschen' }, link: { k: 'none' }, sub: 'mega',
    kids: [
        { id: 'left', k: 'col', w: 8, kids: [] },
        { id: 'right', k: 'col', w: 4, kids: [{ id: 'styles', k: 'links', t: { '*': 'Styles' }, kids: [] }] },
    ],
}]));
const { t } = testPage().translator;
const bar = t('editor.form.bar');

for (const [id, path] of [
    ['bags', bar],
    ['right', `${bar} › Taschen`],
    ['styles', `${bar} › Taschen › ${t('editor.form.columnNumber', 2)}`],
] as const) {
    it(`shows the path to ${id} from the bar in the selected view`, () => {
        const found = locate(parts, id);
        assert.ok(found);
        drawInPage(
            <TitleViewContext.Provider value={{ code: 'de', name: 'Deutsch', defaultWording: false, defaultName: 'English' }}>
                <PartPaneHead part={found.part} parts={parts} descriptions={editorDescriptions()} backLabel="Back" onBack={() => undefined} />
            </TitleViewContext.Provider>
        );

        assert.ok(screen.queryByText(path), `expected the inspector path ${path}`);
    });
}
