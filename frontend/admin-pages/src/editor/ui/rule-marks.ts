/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What marks a row of the tree when a display rule decides when its part shows: the rule glyph, named by the rule's
 * own sentence. A rule where nothing counts yet shows the part to everyone, so it marks nothing.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import { readRule, type RuleVocabulary } from '../domain/display-rule.ts';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import { ruleSentence, type SentenceWords } from '../domain/rule-sentence.ts';
import type { PartMarking, TreeMark } from './tree-marks.ts';

/** The marking of the parts a rule decides on, one mark for each rule field of the kind that holds a rule. */
export const ruleMarking = (
    descriptions: Descriptions,
    vocabulary: RuleVocabulary,
    words: SentenceWords,
    translator: Translator
): PartMarking => (part) =>
    (partKind(descriptions, part.kind)?.fields ?? [])
        .filter((field) => field.type === 'rule')
        .flatMap((field): readonly TreeMark[] => {
            const rule = readRule(part.values[field.name]);
            const sentence = rule === null ? null : ruleSentence(rule, vocabulary, words);

            return sentence === null
                ? []
                : [{ icon: 'rule', label: translator.t('editor.rule.markShown', sentence), tone: 'accent' }];
        });
