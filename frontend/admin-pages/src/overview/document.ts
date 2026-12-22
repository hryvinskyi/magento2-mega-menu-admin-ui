/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    at, bool, items, nullable, oneOf, parsePageDocument, record, text, wholeNumber,
} from '@hryvinskyi/admin-ui';
import { fieldChange, printedTree, treeChange } from '../shared/adapters/changes.ts';
import { partKind } from '../shared/adapters/described-kinds.ts';
import { barFont, measurableBar } from '../shared/adapters/measurable-bar.ts';
import { knownThing, wordedMoment } from '../shared/adapters/version.ts';
import { linkedIn } from '../shared/domain/linked-things.ts';
import type { Fix } from '../shared/domain/fit.ts';

const KINDS = ['regular', 'campaign'] as const;
const STATES = ['off', 'absent', 'gone'] as const;
const FIXES = ['move', 'title'] as const;

function fields(value: unknown, path: string) {
    const row = record(value, path);
    return {
        string: (name: string) => text(row[name], at(path, name)),
        count: (name: string) => wholeNumber(row[name], at(path, name)),
        flag: (name: string) => bool(row[name], at(path, name)),
        one: <W extends string>(name: string, words: readonly W[]) => oneOf(words, row[name], at(path, name)),
        read: <T,>(name: string, read: (raw: unknown, key: string) => T) => read(row[name], at(path, name)),
        optional: <T,>(name: string, read: (raw: unknown, key: string) => T) => nullable(row[name], at(path, name), read),
        list: <T,>(name: string, read: (raw: unknown, key: string) => T) => items(row[name], at(path, name), read),
    };
}

/** An address the page may put in a frame; anything else is no address. */
const framed = (address: string | null) => (address !== null && /^https?:\/\//i.test(address) ? address : null);

function named(value: unknown, path: string) {
    const row = fields(value, path);
    return { id: row.count('id'), name: row.string('name') };
}

function now(value: unknown, path: string) {
    const row = fields(value, path);
    return {
        kind: row.one('kind', KINDS), name: row.string('name'), number: row.optional('number', wholeNumber),
        since: row.optional('since', wordedMoment), until: row.optional('until', wordedMoment),
        current: row.flag('current'), items: row.count('items'), links: row.count('links'),
        follow: row.read('follow', (raw, location) => {
            const follow = fields(raw, location);
            return { bar: follow.count('bar'), names: follow.flag('names'), under: follow.list('under', text),
                products: follow.flag('products') };
        }),
        preview: framed(row.optional('preview', text)),
    };
}

function view(value: unknown, path: string) {
    const row = fields(value, path);
    return { ...named(value, path), theme: row.optional('theme', text), menu: row.optional('menu', named),
        now: row.optional('now', now) };
}

function shop(value: unknown, path: string) {
    const row = fields(value, path);
    return {
        ...named(value, path), brand: row.string('brand'), currency: row.string('currency'), welcome: row.string('welcome'),
        home: row.read('home', (raw, location) => {
            const page = fields(raw, location);
            return { title: page.string('title'), heading: page.string('heading'), summary: page.string('summary') };
        }),
        categories: row.list('categories', (raw, location) => {
            const category = fields(raw, location);
            return { name: category.string('name'), children: category.list('children', text) };
        }),
        leftOut: row.count('leftOut'),
    };
}

function step(value: unknown, path: string) {
    const row = fields(value, path);
    return { kind: row.one('kind', KINDS), name: row.string('name'), at: row.read('at', wordedMoment),
        days: row.count('days'), returns: row.flag('returns') };
}

function leftOut(value: unknown, path: string) {
    const row = fields(value, path);
    return {
        kind: row.string('kind'), state: row.one('state', STATES), name: row.string('name'),
        at: row.optional('at', wordedMoment), ago: row.optional('ago', wholeNumber), views: row.list('views', text),
        kept: row.flag('kept'), version: row.optional('version', wholeNumber),
        places: row.list('places', (raw, location) => {
            const place = fields(raw, location);
            return { item: place.string('item'), under: place.optional('under', text) };
        }),
    };
}

function fix(value: unknown, path: string): Fix {
    const row = fields(value, path);
    return { view: row.count('view'), kind: row.one('kind', FIXES), part: row.string('part'),
        current: row.string('current'), proposed: row.string('proposed') };
}

function draft(value: unknown, path: string) {
    const row = fields(value, path);
    const side = (tree: string, linked: string) => {
        const printed = row.optional(tree, printedTree);
        const things = row.list(linked, knownThing);
        return printed && { tree: printed, linked: linkedIn(things, things.map(thing => thing.storeId)) };
    };
    return {
        saved: row.read('saved', wordedMoment), published: row.flag('published'),
        placementChanged: row.flag('placementChanged'), after: side('tree', 'linked'), before: side('base', 'baseLinked'),
        changes: { tree: row.list('changes', treeChange), design: row.list('design', fieldChange) },
    };
}

function clicks(value: unknown, path: string) {
    const row = fields(value, path);
    return {
        total: row.count('total'), phones: row.count('phones'), hits: row.count('hits'),
        top: row.optional('top', text), previous: row.optional('previous', wholeNumber),
    };
}

export function readOverview(value: unknown, path: string) {
    const row = fields(value, path);
    return {
        first: row.flag('first'), store: row.optional('store', wholeNumber), kept: row.count('kept'),
        storeCode: row.string('storeCode'), shops: row.list('shops', shop), views: row.list('views', view),
        menu: row.optional('menu', (raw, location) => ({
            ...named(raw, location), placed: fields(raw, location).flag('placed'),
        })),
        live: row.optional('live', (raw, location) => {
            const version = fields(raw, location);
            return { kind: version.one('kind', KINDS), name: version.string('name'),
                number: version.optional('number', wholeNumber), since: version.optional('since', wordedMoment) };
        }),
        course: row.list('course', step),
        campaigns: row.list('campaigns', (raw, location) => {
            const campaign = fields(raw, location);
            return { ...named(raw, location), day: campaign.string('day'), days: campaign.count('days'),
                live: campaign.flag('live') };
        }),
        hidden: row.list('hidden', leftOut),
        findings: row.list('findings', (raw, location) => {
            const finding = fields(raw, location);
            return { title: finding.string('title'), detail: finding.string('detail'),
                version: finding.optional('version', wholeNumber) };
        }),
        bars: row.list('bars', measurableBar), fixes: row.list('fixes', fix),
        fonts: row.list('fonts', barFont),
        groups: row.list('groups', (raw, location) => {
            const group = fields(raw, location);
            return { value: group.string('value'), label: group.string('label') };
        }),
        draft: row.optional('draft', draft), parts: row.list('partKinds', partKind),
        ideas: row.optional('ideas', (raw, location) => {
            const ideas = fields(raw, location);
            return {
                own: ideas.count('own'), drafted: ideas.count('drafted'), store: ideas.count('store'),
                kinds: ideas.list('kinds', (one, place) => {
                    const kind = fields(one, place);
                    return { action: kind.string('action'), count: kind.count('count'), view: kind.optional('view', text),
                        name: kind.optional('name', text) };
                }),
            };
        }),
        clicks: row.optional('clicks', clicks),
        setup: row.list('setup', (raw, location) => {
            const pair = fields(raw, location);
            return { label: pair.string('label'), value: pair.string('value') };
        }),
    };
}

export const overview = (page: unknown) =>
    parsePageDocument(page, { urls: [], permissions: ['menus', 'config'], data: readOverview });
export type Overview = ReturnType<typeof overview>;
export type Facts = ReturnType<typeof readOverview>;
export type View = Facts['views'][number];
export type Now = ReturnType<typeof now>;
export type Shop = Facts['shops'][number];
export type Clicks = ReturnType<typeof clicks>;
export type Ideas = NonNullable<Facts['ideas']>;
export type LeftOut = Facts['hidden'][number];
export type Moment = NonNullable<Now['since']>;
