/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { at, bool, filledText, items, record, text } from '@hryvinskyi/admin-ui';
import type { RuleChoice, RuleField, RuleVocabulary } from '../domain/display-rule.ts';

const choice = (value: unknown, path: string): RuleChoice => {
    const fields = record(value, path);

    return { value: text(fields['value'], at(path, 'value')), label: text(fields['label'], at(path, 'label')) };
};

const field = (value: unknown, path: string): RuleField => {
    const fields = record(value, path);

    return {
        code: filledText(fields['type'], at(path, 'type')),
        label: text(fields['label'], at(path, 'label')),
        operators: items(fields['operators'], at(path, 'operators'), choice),
        options: items(fields['options'], at(path, 'options'), choice),
        isDate: fields['scalarType'] === 'date',
        aboutPage: bool(fields['aboutPage'], at(path, 'aboutPage')),
    };
};

/** What a display rule may say, read out of the configuration its builder is given. */
export const ruleVocabulary = (value: unknown, path: string): RuleVocabulary =>
    ({ fields: items(record(value, path)['fields'], at(path, 'fields'), field) });
