/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

export type Kind = 'structure' | 'title' | 'translation';
export type Filter = 'all' | Kind;
export type Action = 'add' | 'move' | 'title' | 'translation' | 'regroup' | 'starter';
export const kinds: Record<Action, Kind> = {
    add: 'structure', move: 'structure', regroup: 'structure', starter: 'structure',
    title: 'title', translation: 'translation',
};

export interface Scope { menu: number; store: number }
/** What a change does: puts something in, rewrites it, takes it out, or only says what to know. */
export type Change = 'add' | 'edit' | 'info' | 'remove';
/** A suggestion, already in the words of the person's language. */
export interface Item {
    id: string;
    action: Action;
    kind: Kind;
    ai: boolean;
    /** The part of the menu it is about. */
    target: string;
    current: string;
    proposed: string;
    title: string;
    reason: string;
    note: string;
    /** The sentence for once it is accepted; empty where the page's own is said. */
    done: string;
    steps: { icon: Change; text: string }[];
    /** What the two texts of a wording are. */
    labels: { current: string; proposed: string };
    /** For a shorter title: how long the one of today is, in words, and whether none in the bar is longer. */
    letters: string;
    longest: boolean;
}
/** The provider of models: what it is set up with and what it has spent this month. */
export interface Provider {
    available: boolean;
    model: string;
    budget: string;
    spent: string;
    exhausted: boolean;
    /** The calls of the month whose price is not known. */
    unpriced: number;
    /** The part of the budget that is spent, from 0 to 1. */
    share: number | null;
}
export interface Edit { id: string; text: string }
export interface Stamp { generation: number; revision: number; baseKey: string }
export interface Review extends Stamp {
    state: 'idle' | 'queued' | 'running' | 'ready' | 'failed' | 'stale';
    ai: boolean;
    initial: boolean;
    look: 'nightly' | 'asked' | 'never';
    askedAt: string | null;
    accepted: number;
    rejected: number;
    items: Item[];
    signals: { from: string; to: string; terms: number; searches: number; clicks: number; categories: number };
    provider: Provider;
}

export function storeFor(storeIds: readonly number[], preferred: number | null) {
    return preferred !== null && storeIds.includes(preferred) ? preferred : storeIds[0] ?? null;
}

export function selection(scope: Scope, { generation, revision, baseKey }: Stamp) {
    return { ...scope, generation, revision, baseKey };
}

export function waiting(review: Review) {
    return review.state === 'queued' || review.state === 'running';
}

/** Whether a model is asked, and if not, what keeps it from being asked. */
export function modelState({ ai, provider }: { ai: boolean; provider: Pick<Provider, 'available' | 'exhausted'> }) {
    if (!provider.available) return 'missing';
    if (provider.exhausted) return 'spent';
    return ai ? 'on' : 'off';
}
export type ModelState = ReturnType<typeof modelState>;

/** What looking again found, beside the suggestions that were waiting before. */
export function lookedAgain(before: readonly string[], items: readonly { id: string }[]) {
    const fresh = items.filter(item => !before.includes(item.id)).length;
    if (fresh) return { message: 'found', count: fresh };
    return { message: items.length ? 'nothingNew' : 'noneFound', count: items.length };
}

export function rowsFor(items: Item[], kind: Filter) {
    return kind === 'all' ? items : items.filter(item => item.kind === kind);
}

export function validTitle(value: string) {
    const title = value.trim();
    return title.length > 0 && [...title].length <= 120 && !/[<>\p{Cc}]/u.test(title);
}
