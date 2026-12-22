/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the island asks the server about display rules, over the page's JSON client and the addresses of its
 * document: what a rule may say, read once for the editor, and who sees a part with a rule, asked with the rule, the
 * store view and the kind of page. Every answer is read before the screen is given any of it.
 *
 * The vocabulary is kept whole for the builder, which reads and checks its own configuration, and read beside it for
 * the words the island needs: each fact's label, its operators and its values, whether it is a date and whether it is
 * about the page. A table whose rows do not say, for each stretch of days, whether the group sees the part stops the
 * read with the place of the member at fault.
 */
import {
    at,
    bool,
    DEFAULT_DEADLINE_MS,
    filledText,
    items,
    nullable,
    READ_DEADLINE_MS,
    record,
    text,
    wholeNumber,
    type JsonClient,
} from '@hryvinskyi/admin-ui';
import type { RuleSetup, RuleVocabularyReading } from '../application/display-rules.ts';
import type { RuleSeeing } from '../application/view-as.ts';
import { ruleVocabulary } from '../../shared/adapters/rule-vocabulary.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { Stretch, WhoSeesAnswer } from '../domain/view-as-offer.ts';
import type { EditorEndpointName } from './editor-document.ts';

/** What a rule may say, as the `ruleVocabulary` endpoint answers it. */
export const parseRuleSetup = (value: unknown, path: string): RuleSetup => {
    const config = record(record(value, path)['config'], at(path, 'config'));

    return {
        builderConfig: config,
        vocabulary: ruleVocabulary(config, at(path, 'config')),
    };
};

const stretch = (value: unknown, path: string): Stretch => {
    const fields = record(value, path);

    return {
        from: filledText(fields['from'], at(path, 'from')),
        to: nullable(fields['to'], at(path, 'to'), filledText),
    };
};

const row = (value: unknown, path: string): WhoSeesAnswer['rows'][number] => {
    const fields = record(value, path);

    return {
        groupId: wholeNumber(fields['groupId'], at(path, 'groupId')),
        name: text(fields['name'], at(path, 'name')),
        shown: items(fields['shown'], at(path, 'shown'), bool),
    };
};

/** The table of who sees a rule, as the `whoSees` endpoint answers it. */
const parseWhoSees = (value: unknown, path: string): WhoSeesAnswer => {
    const fields = record(value, path);

    return {
        stretches: items(fields['stretches'], at(path, 'stretches'), stretch),
        rows: items(fields['rows'], at(path, 'rows'), row),
    };
};

export function pageRuleClient(
    client: JsonClient,
    url: (name: EditorEndpointName) => string
): RuleVocabularyReading & RuleSeeing {
    const asking: RuleVocabularyReading & RuleSeeing = {
        async read(signal: AbortSignal): Promise<RuleSetup> {
            const answer = await client.get(url('ruleVocabulary'), { signal, timeoutMs: READ_DEADLINE_MS });

            return parseRuleSetup(answer, '$');
        },
        async whoSees(rule: StoredValue, storeId: number, page: string, signal: AbortSignal): Promise<WhoSeesAnswer> {
            const answer = await client.post(url('whoSees'), { rule, storeId, page }, {
                signal,
                timeoutMs: DEFAULT_DEADLINE_MS,
            });

            return parseWhoSees(answer, '$');
        },
    };

    return Object.freeze(asking);
}
