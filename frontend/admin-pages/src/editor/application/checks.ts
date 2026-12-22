/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Catalogue } from '../domain/catalogue-rows.ts';
import { CATEGORY_GROUP_KIND } from '../domain/category-group.ts';
import type { StoreBar, TextMeasure } from '../domain/checks/bar.ts';
import type { Finding, ServerCode } from '../domain/checks/findings.ts';
import { ruledParts, seen, type Reading } from '../domain/checks/rules.ts';
import type { RuleVocabulary } from '../domain/display-rule.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { leadingReferenceOf, typedTitleOf } from '../domain/part-title.ts';
import { linkedIn, type KnownThing } from '../domain/linked-things.ts';
import type { BarType, ThemeFamily } from '../domain/theme-family.ts';
import type { Part } from '../domain/tree.ts';
import { HOME_PAGE } from '../domain/view-as.ts';
import type { CatalogueListing } from './ports.ts';
import type { RuleSeeing } from './view-as.ts';

export interface ServerReport {
    readonly findings: readonly (Finding & { code: ServerCode; storeId: number | null })[];
    readonly bars: readonly StoreBar[];
}
export interface CheckReader {
    read(token: string, signal: AbortSignal): Promise<ServerReport | 'expired'>;
}
export interface Checking extends CheckReader {
    fonts(types: readonly BarType[], signal: AbortSignal): Promise<{ measure: TextMeasure; missing: ReadonlySet<BarType> }>;
}
interface Subject {
    readonly parts: readonly Part[];
    readonly descriptions: Descriptions;
    readonly stores: readonly { id: number; code: string; family: string | null; today: string }[];
    readonly pages: readonly { storeId: number; pages: readonly { value: string }[] }[];
    readonly families: readonly ThemeFamily[];
    readonly linked: readonly KnownThing[];
    readonly vocabulary: RuleVocabulary;
    readonly seeing: RuleSeeing | null;
    readonly catalogue: CatalogueListing | null;
}

type Rule = ReturnType<typeof ruledParts>[number];

async function readRules(subject: Subject, rules: readonly Rule[], ids: readonly number[], signal: AbortSignal) {
    const { seeing } = subject;
    const homeStore = ids[0];
    const queries = new Map<string, Promise<Omit<Reading, 'partId'>>>();
    if (!seeing || homeStore === undefined) {
        return [];
    }
    const read = async ({ raw, paged }: Rule) => {
        signal.throwIfAborted();
        const home = await seeing.whoSees(raw, homeStore, HOME_PAGE, signal);
        const others = [];
        if (paged && !seen(home)) {
            const tried = new Set([HOME_PAGE]);
            for (const storeId of ids) {
                const pages = subject.pages.find(one => one.storeId === storeId)?.pages ?? [];
                for (const { value } of pages) {
                    if (tried.has(value)) {
                        continue;
                    }
                    signal.throwIfAborted();
                    tried.add(value);
                    const answer = await seeing.whoSees(raw, storeId, value, signal);
                    others.push(answer);
                    if (seen(answer)) {
                        return { home, others, paged };
                    }
                }
            }
        }
        return { home, others, paged };
    };
    return Promise.all(rules.map(async rule => {
        const key = JSON.stringify(rule.raw);
        const reading = queries.get(key) ?? read(rule);
        queries.set(key, reading);
        return { partId: rule.partId, ...await reading };
    }));
}

async function cataloguesFor(subject: Subject, ids: readonly number[], signal: AbortSignal) {
    const { catalogue, parts, descriptions } = subject;
    const results = new Map<number, Catalogue>();
    if (catalogue) {
        await Promise.all(ids.map(async id => {
            const linked = linkedIn(subject.linked, [id]);
            const code = subject.stores.find(store => store.id === id)?.code;
            const needed = parts.some(part => {
                const ref = leadingReferenceOf(descriptions, part);
                return part.kind === CATEGORY_GROUP_KIND || ((ref?.['k'] === 'cat' || ref?.['k'] === 'cms')
                    && !typedTitleOf(descriptions, part, code) && !linked(ref));
            });
            if (needed) {
                results.set(id, await catalogue.of(id, signal));
            }
        }));
    }
    return results;
}

export async function inspectDraft(subject: Subject, checking: Checking, token: string, signal: AbortSignal) {
    const server = await checking.read(token, signal);
    signal.throwIfAborted();
    if (server === 'expired') {
        return server;
    }
    const ids = server.bars.map(bar => bar.storeId);
    const stores = subject.stores.filter(store => ids.includes(store.id));
    const families = subject.families.filter(family => stores.some(store => store.family === family.code));
    const rules = ruledParts(subject.parts, subject.descriptions, subject.vocabulary);
    const [fonts, readings, catalogues] = await Promise.all([
        checking.fonts(families.flatMap(family => family.barType ?? []), signal),
        readRules(subject, rules, ids, signal),
        cataloguesFor(subject, ids, signal),
    ]);
    const today = stores.find(store => store.id === ids[0])?.today ?? '';
    return { ...server, ...fonts, readings, catalogues, today, families, rules };
}
