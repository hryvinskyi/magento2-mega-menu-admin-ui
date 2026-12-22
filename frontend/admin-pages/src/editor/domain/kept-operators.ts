/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The operators the shop reads in a stored rule and offers for no new condition. The builder writes the operator its
 * row shows, so a stored condition is offered its own; every other row is offered only what a new condition may say.
 */
import { isFields, type Fields } from './stored-values.ts';

/** The field of the configuration naming the operators only a stored condition keeps. */
const KEPT = 'keptOperators';

/** The operators each kind of condition of a stored rule holds, by the type of the condition. */
function heldOperators(rule: unknown, held: Map<string, Set<unknown>> = new Map()): ReadonlyMap<string, ReadonlySet<unknown>> {
    if (!isFields(rule)) {
        return held;
    }
    const type = rule['type'];
    if (typeof type === 'string') {
        held.set(type, (held.get(type) ?? new Set()).add(rule['operator']));
    }
    const conditions: unknown = rule['conditions'];
    if (Array.isArray(conditions)) {
        conditions.forEach((condition: unknown) => heldOperators(condition, held));
    }

    return held;
}

/** A rule as the builder is given it: JSON, or no text at all for no rule. */
function ruleOf(value: string): unknown {
    try {
        return value === '' ? null : JSON.parse(value);
    } catch {
        return null;
    }
}

function offeredField(field: unknown, held: ReadonlyMap<string, ReadonlySet<unknown>>): unknown {
    if (!isFields(field) || !Array.isArray(field[KEPT]) || !Array.isArray(field['operators'])) {
        return field;
    }
    const { [KEPT]: kept, operators, ...rest } = field;
    const ofType = held.get(String(field['type'])) ?? new Set();
    const only: readonly unknown[] = Array.isArray(kept) ? kept : [];
    const listed: readonly unknown[] = Array.isArray(operators) ? operators : [];

    return {
        ...rest,
        operators: listed.filter((operator) => {
            const value = isFields(operator) ? operator['value'] : undefined;

            return !only.includes(value) || ofType.has(value);
        }),
    };
}

/** The builder's configuration for the stored rule `value`, as JSON: each field with the operators it is offered. */
export function configFor(config: Fields, value: string): Fields {
    const fields = config['fields'];
    if (!Array.isArray(fields)) {
        return config;
    }
    const held = heldOperators(ruleOf(value));

    return { ...config, fields: fields.map((field: unknown) => offeredField(field, held)) };
}
