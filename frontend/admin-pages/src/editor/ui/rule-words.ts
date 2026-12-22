/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The page's words a rule's sentence is joined with, and a day as the admin's locale writes it.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import type { SentenceWords } from '../domain/rule-sentence.ts';
import { dayWords } from '../../shared/day-words.ts';

export const sentenceWords = (translator: Translator, locale: string, today: string): SentenceWords => ({
    and: translator.t('editor.rule.and'),
    or: translator.t('editor.rule.or'),
    day: dayWords(locale, today),
});
