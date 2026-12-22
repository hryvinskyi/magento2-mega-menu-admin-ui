/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A stored rule read as the sentence the inspector and the tree show: each condition as its field, its operator and
 * its values in the words of the rule vocabulary, the conditions joined by the group's word, and a nested group of
 * more than one condition in brackets. What does not count yet is left out, and a rule where nothing counts has no
 * sentence.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { condition, group, vocabularyAnswer } from '../../test/rule-fixtures.ts';
import { parseRuleSetup } from '../adapters/rule-client.ts';
import { readRule } from './display-rule.ts';
import { ruleSentence, type SentenceWords } from './rule-sentence.ts';
import type { StoredObject } from './stored-values.ts';

const vocabulary = parseRuleSetup(vocabularyAnswer(), '$').vocabulary;

const words: SentenceWords = { and: 'and', or: 'or', day: (day: string): string => `<${day}>` };

const sentenceOf = (stored: StoredObject): string | null => {
    const rule = readRule(stored);

    return rule === null ? null : ruleSentence(rule, vocabulary, words);
};

describe('the sentence of a rule', () => {
    const rows: readonly (readonly [string, StoredObject, string | null])[] = [
        // an operator on one value, whose value is named by the vocabulary's option
        ['one value, named as the vocabulary names it', group('all', condition('customer_group', '==', '2')), 'Customer group is Wholesale'],
        // an operator on a list: the stored list is split and each value named
        ['a list of values', group('all', condition('customer_group', '()', '2,3')), 'Customer group is one of Wholesale, Retailer'],
        // a date is written as a day, not as the stored text
        ['a date', group('all', condition('date', '>=', '2026-12-01')), 'Date is on or after <2026-12-01>'],
        // a fact compared with text keeps its value whole, commas and all
        ['a value typed as text', group('all', condition('weather', '==', 'rain, hail')), 'Weather is rain, hail'],
        // a value the vocabulary does not list is shown as it is stored
        ['a value the vocabulary does not list', group('all', condition('customer_group', '==', '9')), 'Customer group is 9'],
        // a field the vocabulary does not know is shown by its code, with its operator's code
        ['a field the vocabulary does not know', group('all', condition('moon_phase', '!=', 'full')), 'moon_phase != full'],
        // the conditions of an `all` group are joined by "and"
        [
            'an all group',
            group('all', condition('customer_group', '==', '2'), condition('page_type', '==', 'home')),
            'Customer group is Wholesale and Page type is Home page',
        ],
        // the conditions of an `any` group by "or", and a nested group of two in brackets
        [
            'a nested group of two inside an any group',
            group(
                'any',
                condition('customer_group', '()', '2,3'),
                group('all', condition('page_type', '==', 'cms'), condition('cms_page', '()', 'contact,about'))
            ),
            'Customer group is one of Wholesale, Retailer or (Page type is CMS page and CMS page is one of Contact, About us)',
        ],
        // a nested group left with one condition needs no brackets
        [
            'a nested group of one',
            group('all', condition('customer_group', '==', '2'), group('any', condition('date', '<=', '2026-12-21'))),
            'Customer group is Wholesale and Date is on or before <2026-12-21>',
        ],
        // a condition with no value yet and an empty group are left out
        [
            'what does not count yet',
            group('all', condition('customer_group', '==', '2'), condition('date', '>=', ''), group('any')),
            'Customer group is Wholesale',
        ],
        // nothing counts: no sentence at all
        ['a rule where nothing counts', group('all', condition('date', '>=', '')), null],
    ];

    for (const [what, stored, sentence] of rows) {
        it(`reads ${what}`, () => {
            assert.equal(sentenceOf(stored), sentence);
        });
    }
});
