/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A display rule read as one sentence, in the words the vocabulary gives each fact, its operators and its values.
 *
 * A condition reads as the fact, the operator and the value. A fact compared with a list of values names each value
 * its list holds, joined by commas; a fact compared with text keeps the text whole, commas and all; a date reads as a
 * day; a value or a fact the vocabulary does not know is shown by its code. The conditions of a group are joined by
 * "and" or "or", and a group inside another that joins two or more is put in brackets. Only what counts is read:
 * a rule where nothing counts has no sentence.
 */
import { countingNodes, type RuleCondition, type RuleField, type RuleGroup, type RuleNode, type RuleVocabulary } from './display-rule.ts';

/** The words a sentence is joined with, and how a day is written; the page's own. */
export interface SentenceWords {
    readonly and: string;
    readonly or: string;
    /** A day, given as `YYYY-MM-DD`, as a person reads it. */
    day(day: string): string;
}

const labelOf = (choices: readonly { readonly value: string; readonly label: string }[], value: string): string =>
    choices.find((choice) => choice.value === value)?.label ?? value;

function valueOf(field: RuleField, value: string, words: SentenceWords): string {
    if (field.isDate) {
        return words.day(value.trim());
    }
    if (field.options.length === 0) {
        return value;
    }

    return value
        .split(',')
        .map((one) => labelOf(field.options, one.trim()))
        .join(', ');
}

function conditionSentence(condition: RuleCondition, vocabulary: RuleVocabulary, words: SentenceWords): string {
    const field = vocabulary.fields.find((known) => known.code === condition.field);
    if (field === undefined) {
        return `${condition.field} ${condition.operator} ${condition.value}`;
    }

    return `${field.label} ${labelOf(field.operators, condition.operator)} ${valueOf(field, condition.value, words)}`;
}

function groupSentence(group: RuleGroup, vocabulary: RuleVocabulary, words: SentenceWords, nested: boolean): string {
    const nodes = countingNodes(group);
    if (nodes.length === 1 && nodes[0]) return nodeSentence(nodes[0], vocabulary, words);
    const joined = nodes
        .map((node) => nodeSentence(node, vocabulary, words))
        .join(` ${group.joins === 'any' ? words.or : words.and} `);

    return nested && nodes.length > 1 ? `(${joined})` : joined;
}

function nodeSentence(node: RuleNode, vocabulary: RuleVocabulary, words: SentenceWords): string {
    return node.kind === 'condition'
        ? conditionSentence(node, vocabulary, words)
        : groupSentence(node, vocabulary, words, true);
}

/** The rule as a sentence; nothing when nothing in it counts. */
export function ruleSentence(rule: RuleGroup, vocabulary: RuleVocabulary, words: SentenceWords): string | null {
    return countingNodes(rule).length === 0 ? null : groupSentence(rule, vocabulary, words, false);
}
