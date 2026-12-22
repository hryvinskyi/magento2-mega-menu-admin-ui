/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The mark a part's row in the tree carries when a display rule decides when it shows: the rule glyph, named by the
 * rule's own sentence. A rule where nothing counts yet shows the part to everyone, so it marks nothing.
 */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { testPage } from '../../test/editor-harness.tsx';
import { condition, group, vocabularyAnswer } from '../../test/rule-fixtures.ts';
import { parseRuleSetup } from '../adapters/rule-client.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import type { Part } from '../domain/tree.ts';
import { ruleMarking } from './rule-marks.ts';

const translator = testPage().translator;
const marking = ruleMarking(editorDescriptions(), parseRuleSetup(vocabularyAnswer(), '$').vocabulary, {
    and: 'and',
    or: 'or',
    day: (day: string): string => day,
}, translator);

const item = (more: StoredObject = {}): Part => {
    const part = treeOf(storedTree([{ id: 'i_trade', k: 'item', link: { k: 'none' }, sub: 'none', ...more }])).parts[0];
    assert.ok(part !== undefined);

    return part;
};

it('marks a part whose rule has a condition that counts with the rule glyph and the rule’s sentence', () => {
    assert.deepEqual(marking(item({ cond: group('all', condition('customer_group', '==', '2')) })), [{
        icon: 'rule',
        label: translator.t('editor.rule.markShown', 'Customer group is Wholesale'),
        tone: 'accent',
    }]);
});

it('marks neither a part with no rule nor one whose rule has nothing that counts yet', () => {
    assert.deepEqual(marking(item()), []);
    assert.deepEqual(marking(item({ cond: group('all', condition('customer_group', '==', '')) })), []);
});
