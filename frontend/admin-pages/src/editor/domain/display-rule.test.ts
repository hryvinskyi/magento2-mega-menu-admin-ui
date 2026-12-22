/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A display rule as the island reads it: whether it has a condition that counts, whether it looks at the page, and
 * the rule the builder hands over, read as data rather than kept as text.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { condition, group, vocabularyAnswer } from '../../test/rule-fixtures.ts';
import { parseRuleSetup } from '../adapters/rule-client.ts';
import { hasCompleteCondition, looksAtPage, readRule, ruleFromBuilder } from './display-rule.ts';
import type { StoredValue } from './stored-values.ts';

const vocabulary = parseRuleSetup(vocabularyAnswer(), '$').vocabulary;

describe('whether a rule has a condition that counts', () => {
    const rows: readonly (readonly [string, StoredValue | undefined, boolean])[] = [
        // a field, an operator and a value: the one shape that counts
        ['a condition with its value', group('all', condition('customer_group', '==', '2')), true],
        // the value is what the builder leaves empty while a row is being filled in
        ['a condition with no value yet', group('all', condition('customer_group', '()', '')), false],
        // a group holding only an empty group is skipped whole
        ['an empty group inside the rule', group('all', group('any')), false],
        // a condition that counts may stand deep inside groups
        ['a nested condition with its value', group('any', group('all', condition('date', '>=', '2026-12-01'))), true],
        // a part holds no rule at all
        ['no rule', undefined, false],
    ];

    for (const [what, stored, counts] of rows) {
        it(`answers ${String(counts)} for ${what}`, () => {
            const rule = readRule(stored);

            assert.equal(rule !== null && hasCompleteCondition(rule), counts);
        });
    }
});

describe('whether a rule looks at the page', () => {
    it('does when any condition is on a fact about the page, even one not filled in yet', () => {
        const rule = readRule(group('all', condition('customer_group', '==', '2'), condition('cms_page', '()', '')));

        assert.equal(rule !== null && looksAtPage(rule, vocabulary), true);
    });

    it('does not when every condition is on a fact about the visitor or the day', () => {
        const rule = readRule(group('all', condition('customer_group', '==', '2'), condition('date', '>=', '2026-12-01')));

        assert.equal(rule !== null && looksAtPage(rule, vocabulary), false);
    });
});

describe('the rule the builder hands over', () => {
    it('is read as the stored form, not kept as the text it arrived in', () => {
        const stored = group('all', condition('customer_group', '()', '2,3'));

        assert.deepEqual(ruleFromBuilder(JSON.stringify(stored)), { ok: true, rule: stored });
    });

    it('is no rule when the builder holds nothing', () => {
        assert.deepEqual(ruleFromBuilder(''), { ok: true, rule: null });
    });

    it('is refused when it is not a group the stored form can hold', () => {
        assert.deepEqual(ruleFromBuilder('{"type":'), { ok: false });
        assert.deepEqual(ruleFromBuilder('[1,2]'), { ok: false });
    });
});
