/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    at, bool, ContractError, isContractError, items, nullable, oneOf, parsePageDocument, record, text, wholeNumber,
} from '@hryvinskyi/admin-ui';
import { barFont, measurableBar } from '../shared/adapters/measurable-bar.ts';
import type { Counted, Destination, Place, Range, Series } from './domain/report.ts';
import type { Idea } from './wording/hints.ts';

function count(value: unknown, path: string) {
    const n = wholeNumber(value, path);
    if (!Number.isSafeInteger(n) || n < 0) throw new ContractError(path, 'nonnegative integer');
    return n;
}

function date(value: unknown, path: string) {
    const day = text(value, path);
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day))
        || new Date(day).toISOString().slice(0, 10) !== day) throw new ContractError(path, 'calendar day');
    return day;
}

function fields(value: unknown, path: string) {
    const row = record(value, path);
    return {
        label: (name: string) => text(row[name], at(path, name)),
        number: (name: string) => count(row[name], at(path, name)),
        flag: (name: string) => bool(row[name], at(path, name)),
        optional: <T>(name: string, read: (raw: unknown, key: string) => T) => nullable(row[name], at(path, name), read),
        list: <T>(name: string, read: (raw: unknown, key: string) => T) => items(row[name], at(path, name), read),
    };
}

const PLACES: readonly Place[] = ['', 'bar', 'tab', 'banner', 'links', 'products'];

function anchor(value: unknown, path: string): Destination {
    const { label, list } = fields(value, path);
    return {
        top: label('top'), link: label('link'), title: label('title'), barTitle: label('barTitle'),
        path: list('path', text), place: oneOf(PLACES, label('place'), at(path, 'place')),
    };
}

const SUBMENUS = ['dropdown', 'panel', 'tabs'] as const;

/** The menu the shop draws, at an address a frame may open, and the items of its bar that open. */
function map(value: unknown, path: string) {
    const { optional, list } = fields(value, path);
    const address = optional('address', text);
    return {
        address: address !== null && /^https?:\/\//i.test(address) ? address : null,
        items: list('items', (raw, key) => {
            const item = fields(raw, key);
            return { key: item.label('key'), kind: oneOf(SUBMENUS, item.label('kind'), at(key, 'kind')) };
        }),
    };
}

function idea(value: unknown, path: string): Idea {
    const { label } = fields(value, path);
    return { part: label('part'), into: label('into'), title: label('title'), text: label('text') };
}

/** The numbers of the days on both kinds of screen, as many on the one as on the other. */
function series(value: unknown, path: string): Series {
    const { list } = fields(value, path);
    const wide = list('wide', count), phone = list('phone', count);
    if (!wide.length || wide.length !== phone.length) throw new ContractError(path, 'a number for each day');
    return { wide, phone };
}

function counted(value: unknown, path: string): Counted {
    const { label, flag, list } = fields(value, path);
    const row = record(value, path);
    const openings = fields(row['openings'], at(path, 'openings'));
    const opened = record(row['openings'], at(path, 'openings'));
    return {
        to: date(label('to'), at(path, 'to')), since: date(label('since'), at(path, 'since')), today: flag('today'),
        clicks: series(row['clicks'], at(path, 'clicks')),
        links: list('links', (raw, key) => {
            const link = fields(raw, key);
            return { top: link.label('top'), link: link.label('link'), ...series(raw, key) };
        }),
        openings: {
            since: openings.optional('since', date),
            opens: series(opened['opens'], at(path, 'opens')),
            followed: series(opened['followed'], at(path, 'followed')),
        },
        live: list('live', count),
        versions: list('versions', (raw, key) => {
            const version = fields(raw, key);
            return {
                id: version.number('id'), name: version.label('name'), number: version.optional('number', count),
                campaign: version.flag('campaign'),
            };
        }),
    };
}

function period(days: number, path: string): Range {
    if (days === 7 || days === 30 || days === 90) return days;
    throw new ContractError(path, 'report period');
}

function data(value: unknown, path: string) {
    try {
        const row = fields(value, path);
        if (row.flag('failed')) return null;
        return {
            store: row.optional('store', count), menu: row.optional('menu', count), now: date(row.label('now'), path),
            off: row.flag('off'), offSince: row.optional('offSince', date), paused: row.list('paused', count),
            published: row.flag('published'), current: row.flag('current'),
            days: period(row.number('days'), path), device: oneOf(['phone', 'wide', 'all'], row.label('device'), path),
            menus: row.list('menus', (raw, key) => {
                const menu = fields(raw, key);
                return { id: menu.number('id'), name: menu.label('name') };
            }),
            links: row.list('links', anchor), counted: row.optional('counted', counted),
            map: row.optional('map', map), bars: row.list('bars', measurableBar), fonts: row.list('fonts', barFont),
            ideas: row.optional('ideas', (raw, key) => {
                const ideas = fields(raw, key);
                return { store: ideas.number('store'), items: ideas.list('items', idea) };
            }),
        };
    } catch (error) {
        if (!isContractError(error)) throw error;
        return null;
    }
}

export const clicks = (raw: unknown) => parsePageDocument(raw, { urls: [], permissions: ['config'], data });
export type Document = ReturnType<typeof clicks>;
export type Data = NonNullable<Document['data']>;
export type DrawnMap = NonNullable<Data['map']>;
