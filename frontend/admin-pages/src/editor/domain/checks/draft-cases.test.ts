/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What needs a look in a draft on screen, in the cases the server finds it in as well: the list of menus and the
 * editor count the same findings of one draft.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { draftCheckCases } from '../../../test/draft-check-cases.ts';
import { editorData, editorDocument, editorPhrases } from '../../../test/editor-document-fixtures.ts';
import { editorDescriptions, treeOf } from '../../../test/editor-fixtures.ts';
import { vocabularyAnswer } from '../../../test/rule-fixtures.ts';
import { parseEditorDocument } from '../../adapters/editor-document.ts';
import { parseRuleSetup } from '../../adapters/rule-client.ts';
import { DEFAULT_DESIGN } from '../menu-design.ts';
import { colourChecks } from './colours.ts';
import { ruleChecks, ruledParts } from './rules.ts';

const { families } = parseEditorDocument(editorDocument(editorData(), editorPhrases())).data;
const { vocabulary } = parseRuleSetup(vocabularyAnswer(), '$');
const TODAY = '2026-12-10';

describe('the colours of a draft', () => {
    for (const { rule, families: painted, accent, parts, findings } of draftCheckCases().colours) {
        it(rule, () => {
            const [family] = families;
            assert.ok(family);
            const found = colourChecks(
                treeOf({ v: 1, kids: parts }).parts,
                { ...DEFAULT_DESIGN, hl: accent },
                painted.map((colours, index) => ({ ...family, code: `family-${index}`, colours })),
            );
            assert.deepEqual(found.filter((one) => one.tone === 'error').map((one) => [one.code, one.partId]), findings);
        });
    }
});

describe('the display rules of a draft', () => {
    for (const { rule, cond, shown, never } of draftCheckCases().rules) {
        it(rule, () => {
            const { parts } = treeOf({ v: 1, kids: [{ k: 'item', id: 'offer', cond }] });
            const home = {
                stretches: (shown[0] ?? [true]).map((_, day) => ({ from: `2026-12-1${day}`, to: null })),
                rows: shown.map((group, index) => ({ groupId: index, name: `Group ${index}`, shown: group })),
            };
            const readings = ruledParts(parts, editorDescriptions(), vocabulary)
                .map((ruled) => ({ ...ruled, home, others: [] }));
            assert.equal(ruleChecks(readings, TODAY).some((one) => one.code === 'never'), never);
        });
    }
});
