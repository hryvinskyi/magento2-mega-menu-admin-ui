/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Ideas } from '../document.ts';
import { numberWord, opening, type Words } from './words.ts';

/** What a suggestion is, by what it would do; one with no words of its own is an idea for the menu's structure. */
const nouns = new Map(['title', 'translation', 'regroup'].map(action => [action, 'overview.idea.' + action]));

/** Where the waiting suggestions come from, and what the drafted ones are. */
export function ideasLine({ own, drafted, kinds }: Ideas, words: Words) {
    const { t, tn, list } = words;
    const said = kinds.map(({ action, count, view, name }) => {
        const about = view ?? name;
        const noun = nouns.get(action);
        const spelled = numberWord(count, words);
        return noun && about !== null ? tn(noun, count, about, spelled) : tn('overview.idea.structure', count, spelled);
    });
    const numbers = own ? tn('overview.ideas.own', own, numberWord(own, words)) : '';
    const ai = drafted ? tn('overview.ideas.ai', drafted, numberWord(drafted, words), list(said)) : '';
    return numbers && ai ? t('overview.ideas.both', opening(numbers), ai) : t('overview.ideas.alone', opening(numbers || ai));
}
