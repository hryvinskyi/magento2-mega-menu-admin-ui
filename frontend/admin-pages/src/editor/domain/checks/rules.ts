/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { hasCompleteCondition, looksAtPage, readRule, type RuleVocabulary } from '../display-rule.ts';
import { partKind, type Descriptions } from '../kind-descriptions.ts';
import type { Part } from '../tree.ts';
import type { WhoSeesAnswer } from '../view-as-offer.ts';

export function ruledParts(parts: readonly Part[], descriptions: Descriptions, vocabulary: RuleVocabulary) {
    const visit = (part: Part): Part[] => [part, ...part.children.flatMap(visit)];
    return parts.flatMap(visit).flatMap(part => (partKind(descriptions, part.kind)?.fields ?? [])
        .filter(field => field.type === 'rule').flatMap(field => {
            const raw = part.values[field.name];
            const rule = readRule(raw);
            return raw && rule && hasCompleteCondition(rule)
                ? [{ partId: part.id, raw, rule, paged: !vocabulary.fields.length || looksAtPage(rule, vocabulary) }] : [];
        }));
}

export interface Reading {
    readonly partId: string;
    readonly home: WhoSeesAnswer;
    readonly others: readonly WhoSeesAnswer[];
    readonly paged?: boolean;
}

export const seen = (answer: WhoSeesAnswer) => answer.rows.some(row => row.shown.some(Boolean));

export function ruleChecks(readings: readonly Reading[], today: string) {
    const results: { code: 'never' | 'rules'; partId: string | null; tone: 'ok' | 'error';
        facts: { count?: number; variants?: number; paged?: boolean } }[] = [];
    if (!readings.length) {
        return results;
    }
    const signatures = new Map<number, string>();
    for (const { partId, home, others, paged } of readings) {
        // The offered visits sample pages from the saved menu. A draft can name a different category or page.
        if (!paged && home.rows.length && home.stretches.length && !seen(home) && !others.some(seen)) {
            results.push({ code: 'never', partId, tone: 'error', facts: {} });
        }
        const index = home.stretches.findIndex(s => s.from <= today && (!s.to || today <= s.to));
        for (const row of home.rows) {
            const prefix = signatures.get(row.groupId) ?? '';
            signatures.set(row.groupId, prefix + (row.shown[index] ? '1' : '0'));
        }
    }
    results.push({ code: 'rules', partId: null, tone: 'ok', facts: {
        count: readings.length, variants: new Set(signatures.values()).size,
        paged: readings.some(r => r.paged || r.others.length > 0),
    } });
    return results;
}
