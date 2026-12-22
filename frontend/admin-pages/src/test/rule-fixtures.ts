/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Display rules as these tests write them: what the server answers for the rule vocabulary, and rules in the stored
 * form the engine reads, built from groups and conditions.
 */
import type { StoredObject } from '../editor/domain/stored-values.ts';

type Json = Record<string, unknown>;

/** The type the engine stores a rule's groups under. */
export const GROUP_TYPE = 'mega_menu/combine';

/** One field of the builder, as the vocabulary endpoint answers it. */
const field = (
    type: string,
    label: string,
    operators: readonly (readonly [string, string])[],
    options: readonly (readonly [string, string])[],
    more: Json = {}
): Json => ({
    type,
    label,
    attribute: null,
    operators: operators.map(([value, text]) => ({ value, label: text })),
    aboutPage: false,
    valueType: options.length === 0 ? 'text' : 'select',
    options: options.map(([value, text]) => ({ value, label: text })),
    ...more,
});

const CHOICE_OPERATORS = [['==', 'is'], ['!=', 'is not'], ['()', 'is one of'], ['!()', 'is not one of']] as const;

/** What the vocabulary endpoint answers: the engine's facts, a date among them, and one compared with text. */
export const vocabularyAnswer = (): Json => ({
    config: {
        combineType: GROUP_TYPE,
        emptyStateMessage: 'No conditions: shown to every visitor, on every page, on every day.',
        fields: [
            field('customer_group', 'Customer group', CHOICE_OPERATORS, [
                ['0', 'NOT LOGGED IN'],
                ['2', 'Wholesale'],
                ['3', 'Retailer'],
            ]),
            field('date', 'Date', [['>=', 'is on or after'], ['<=', 'is on or before']], [], { scalarType: 'date' }),
            field('page_type', 'Page type', CHOICE_OPERATORS, [['home', 'Home page'], ['cms', 'CMS page']], {
                aboutPage: true,
            }),
            field('cms_page', 'CMS page', CHOICE_OPERATORS, [['contact', 'Contact'], ['about', 'About us']], {
                aboutPage: true,
            }),
            field('weather', 'Weather', [['==', 'is']], []),
        ],
    },
});

/** A condition in the stored form. */
export const condition = (type: string, operator: string, value: string): StoredObject =>
    ({ type, attribute: null, operator, value, is_value_processed: false });

/** A group in the stored form, joining what it holds by `all` or `any`. */
export const group = (aggregator: 'all' | 'any', ...conditions: readonly StoredObject[]): StoredObject =>
    ({ type: GROUP_TYPE, aggregator, conditions });
