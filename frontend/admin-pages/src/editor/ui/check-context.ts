/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Translator } from '@hryvinskyi/admin-ui';
import type { EditorFacts } from '../adapters/editor-document.ts';
import type { ruledParts } from '../domain/checks/rules.ts';
import type { RuleVocabulary } from '../domain/display-rule.ts';
import { linkedIn } from '../domain/linked-things.ts';
import type { MenuDesign } from '../domain/menu-design.ts';
import { ruleSentence } from '../domain/rule-sentence.ts';
import { locate, type Part } from '../domain/tree.ts';
import type { checkSummary, CheckRoutes } from './check-words.ts';
import { sentenceWords } from './rule-words.ts';
import { shopTime } from '../../shared/scheduling.ts';
import { partName } from './tree-layout.ts';

/** The draft the checks were run over, with the display rules they read in it. */
export interface CheckedDraft {
    readonly parts: readonly Part[];
    readonly design: MenuDesign;
    readonly rules: ReturnType<typeof ruledParts>;
}

/** What the words of the checks draw on: the shop, the draft that was checked and the admin's language. */
export function checkContext(shown: {
    readonly facts: EditorFacts;
    readonly vocabulary: RuleVocabulary;
    readonly translator: Translator;
    readonly locale: string;
    readonly routes: CheckRoutes;
}, { parts, design, rules }: CheckedDraft): Parameters<typeof checkSummary>[0] {
    const { facts, vocabulary, translator, locale, routes } = shown;
    const today = shopTime(facts.now.at, facts.zone);

    return {
        t: translator.t, tn: translator.tn, n: translator.n, routes, locale, facts,
        submenus: design.submenus || facts.submenuLoading,
        name: (id, store) => {
            const part = locate(parts, id)?.part;
            const view = facts.stores.find(one => store === null ? one.isDefault : one.id === store);
            const linked = linkedIn(facts.linked, [view?.id ?? null, ...facts.menu.storeIds]);
            return part ? partName(facts.descriptions, part, linked, view?.code ?? '*') : '';
        },
        sentence: id => {
            const rule = rules.find(one => one.partId === id);
            return rule ? ruleSentence(rule.rule, vocabulary, sentenceWords(translator, locale, today)) ?? '' : '';
        },
    };
}
