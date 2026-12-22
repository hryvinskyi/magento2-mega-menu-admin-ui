/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A part's display rule as the island reads it: the groups and conditions of the stored form, and the words the
 * server's vocabulary gives each fact a rule may ask about.
 *
 * Whether a rule holds for a visit is the server's to say. This reads a rule only for what the screen shows of it:
 * whether anything in it counts yet, whether it looks at the page, and the rule the builder hands back.
 *
 * A condition counts once it has an operator and a value; one still being filled in, and a group holding nothing that
 * counts, are skipped — as the engine skips them — so a rule where nothing counts shows the part to everyone.
 */
import { isFields, readStored, type StoredValue } from './stored-values.ts';

/** One choice of a field: an operator or a value, with what the admin reads for it. */
export interface RuleChoice {
    readonly value: string;
    readonly label: string;
}

/** One fact a rule may ask about a visit, in the server's words. */
export interface RuleField {
    readonly code: string;
    readonly label: string;
    readonly operators: readonly RuleChoice[];
    /** The values it is compared with; none for a fact compared with text. */
    readonly options: readonly RuleChoice[];
    readonly isDate: boolean;
    /** Whether the fact is about the page a visitor is on, so who sees the part depends on the page. */
    readonly aboutPage: boolean;
}

/** Every fact a rule may ask about, in the server's order. */
export interface RuleVocabulary {
    readonly fields: readonly RuleField[];
}

/** The vocabulary before the server has given it: every fact is named by its code. */
export const NO_VOCABULARY: RuleVocabulary = Object.freeze({ fields: [] });

export interface RuleCondition {
    readonly kind: 'condition';
    /** The code of the fact asked about. */
    readonly field: string;
    readonly operator: string;
    /** The value as stored: one value, or several joined by commas. */
    readonly value: string;
}

export interface RuleGroup {
    readonly kind: 'group';
    readonly joins: 'all' | 'any';
    readonly nodes: readonly RuleNode[];
}

export type RuleNode = RuleCondition | RuleGroup;

/** The rule the builder handed over, as stored fields; nothing when it holds no rule; or not a rule at all. */
export type BuilderRule = { readonly ok: true; readonly rule: StoredValue | null } | { readonly ok: false };

const textOfValue = (value: unknown): string => {
    if (typeof value === 'string') {
        return value;
    }
    if (typeof value === 'number') {
        return String(value);
    }

    return Array.isArray(value) ? value.map(textOfValue).join(',') : '';
};

const isGroup = (value: unknown): value is Readonly<Record<string, unknown>> & { readonly conditions: readonly unknown[] } =>
    isFields(value) && Array.isArray(value['conditions']);

function nodeOf(value: unknown): RuleNode | null {
    if (isGroup(value)) {
        return groupOf(value);
    }
    if (!isFields(value) || typeof value['type'] !== 'string') {
        return null;
    }

    return {
        kind: 'condition',
        field: value['type'],
        operator: typeof value['operator'] === 'string' ? value['operator'] : '',
        value: textOfValue(value['value']),
    };
}

function groupOf(value: Readonly<Record<string, unknown>> & { readonly conditions: readonly unknown[] }): RuleGroup {
    return {
        kind: 'group',
        joins: value['aggregator'] === 'any' ? 'any' : 'all',
        nodes: value.conditions.map(nodeOf).filter((node): node is RuleNode => node !== null),
    };
}

/** The rule a part holds, read leniently: what is not a group or a condition is left out; nothing for no rule. */
export const readRule = (stored: StoredValue | undefined): RuleGroup | null => (isGroup(stored) ? groupOf(stored) : null);

/** Whether a condition is filled in far enough to count. */
export const isComplete = (condition: RuleCondition): boolean =>
    condition.operator !== '' && condition.value.trim() !== '';

const counts = (node: RuleNode): boolean => (node.kind === 'condition' ? isComplete(node) : hasCompleteCondition(node));

/** Whether anything in the rule counts, deep inside groups included. */
export function hasCompleteCondition(group: RuleGroup): boolean {
    return group.nodes.some(counts);
}

/** What in a group counts, in its order. */
export const countingNodes = (group: RuleGroup): readonly RuleNode[] => group.nodes.filter(counts);

const fieldsAboutPage = (vocabulary: RuleVocabulary): ReadonlySet<string> =>
    new Set(vocabulary.fields.filter((field) => field.aboutPage).map((field) => field.code));

function asksAbout(node: RuleNode, codes: ReadonlySet<string>): boolean {
    return node.kind === 'condition' ? codes.has(node.field) : node.nodes.some((inner) => asksAbout(inner, codes));
}

/** Whether any condition of the rule asks about the page, one still being filled in included. */
export const looksAtPage = (rule: RuleGroup, vocabulary: RuleVocabulary): boolean =>
    asksAbout(rule, fieldsAboutPage(vocabulary));

/** The rule the builder hands over as text, read as stored fields: a group, or no rule when it holds nothing. */
export function ruleFromBuilder(text: string): BuilderRule {
    if (text.trim() === '') {
        return { ok: true, rule: null };
    }
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch {
        return { ok: false };
    }
    if (!isGroup(parsed)) {
        return { ok: false };
    }
    const read = readStored(parsed, '');

    return read.ok ? { ok: true, rule: read.value } : { ok: false };
}
