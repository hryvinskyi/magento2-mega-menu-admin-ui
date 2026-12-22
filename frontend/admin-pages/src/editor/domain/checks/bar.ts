/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Catalogue } from '../catalogue-rows.ts';
import { CATEGORY_GROUP_KIND } from '../category-group.ts';
import { isObject } from '../field-values.ts';
import { categoriesOfGroup, categoriesUsedBy, overrideOf } from '../group-categories.ts';
import { partKind, type Descriptions } from '../kind-descriptions.ts';
import { linkedIn, type KnownThing } from '../linked-things.ts';
import type { MenuDesign } from '../menu-design.ts';
import { designOf } from '../own-design.ts';
import { leadingReferenceOf, typedTitleOf } from '../part-title.ts';
import { inspectorScreens, shownOn } from '../preview-frame.ts';
import type { StoredObject } from '../stored-values.ts';
import { heldShape } from '../submenu-choice.ts';
import type { BarType, ThemedStore, ThemeFamily } from '../theme-family.ts';
import type { Part } from '../tree.ts';

export type TextMeasure = (type: BarType, text: string, size: number, weight: number) => number;
export interface StoreBar {
    readonly storeId: number;
    readonly groups: readonly {
        readonly group: number;
        readonly leftOut: readonly { readonly part: string; readonly reason: 'rule' | 'nothing_to_show' }[];
    }[];
}

export interface BarInput {
    readonly parts: readonly Part[];
    readonly bars: readonly StoreBar[];
    readonly families: readonly ThemeFamily[];
    readonly stores: readonly (ThemedStore & { readonly code: string })[];
    readonly descriptions: Descriptions;
    readonly linked: readonly KnownThing[];
    readonly design: MenuDesign;
    readonly drawn: { readonly storeId: number; readonly barRoom?: { viewport: number; width: number } };
    readonly measure: TextMeasure;
    readonly catalogues?: ReadonlyMap<number, Catalogue>;
    readonly previews?: readonly { storeId: number; address: string }[];
}

interface Entry {
    title: string;
    submenu: boolean;
    outside: boolean;
    badge: unknown;
    style: StoredObject;
}

const host = (url: string) => /^https?:\/\/(?:[^/]*@)?([^/:?#]+)/i.exec(url)?.[1]?.toLowerCase();

function entries(input: BarInput, storeId: number, code: string): (part: Part) => Entry[] {
    const { descriptions, linked, parts } = input;
    const catalogue = input.catalogues?.get(storeId);
    const resolve = linkedIn(linked, [storeId, ...input.stores.map(store => store.id)]);
    const used = categoriesUsedBy(descriptions, parts);
    const shop = host(input.previews?.find(view => view.storeId === storeId)?.address ?? '');
    return part => {
        const style = designOf(part.values);
        if (part.kind === CATEGORY_GROUP_KIND && catalogue) {
            return categoriesOfGroup(catalogue, part, used, code).map(category => ({
                title: category.name, style, outside: false,
                submenu: Number(part.values['depth']) > 1 && category.below > 0,
                badge: overrideOf(part, category.id)?.['badge'],
            }));
        }
        const kind = partKind(descriptions, part.kind);
        const shape = kind && heldShape(kind, part.values);
        const ref = leadingReferenceOf(descriptions, part);
        const target = ref?.['k'] === 'url' ? host(String(ref['u'])) : undefined;
        const name = ref?.['k'] === 'cat'
            ? catalogue?.categories.find(category => category.id === ref['id'])?.name
            : catalogue?.pages.find(page => page.identifier === ref?.['id'])?.title;
        return [{
            title: typedTitleOf(descriptions, part, code) ?? name ?? resolve(ref)?.name ?? '',
            submenu: !!shape && shape !== 'none', outside: !!target && target !== shop,
            badge: part.values['badge'], style,
        }];
    };
}

function entryWidth(entry: Entry, type: BarType, { design, measure }: BarInput): number {
    const { style, submenu, badge } = entry;
    const caps = style['tt'] === 'caps' || (style['tt'] !== 'typed' && design.caps);
    const size = Number(style['fs']) || (design.caps ? type.capsSize : type.size);
    const weight = Number(style['fw']) || type.weight;
    const space = size * (caps ? type.capsLetterSpacing : type.letterSpacing);
    const text = (value: string) => measure(type, value, size, weight) + [...value].length * space;
    const letters = (value: string) => caps ? value.toUpperCase() : value;
    let title = text(letters(entry.title.trim().replace(/\s+/g, ' ')));
    const click = submenu && design.trigger === 'click';
    const mark = click ? type.openMark : entry.outside ? type.outsideMark : '';
    const after = mark ? text(mark) + (click ? type.openMarkGap : type.outsideMarkGap) : 0;
    const label = typeof badge === 'string' ? letters(badge) : '';
    const tagged = label ? type.badgeBase + measure(type, label, type.badgeSize, type.badgeWeight)
        + [...label].length * type.badgeSize * type.badgeLetterSpacing : 0;
    const icon = style['ic'];
    const beside = isObject(icon) && icon['v']
        ? icon['k'] === 'img' ? (icon['pos'] === 'above' ? 44 : 22) : 18
        : 0;
    const above = beside && isObject(icon) && icon['pos'] === 'above';
    title = above ? Math.max(title, beside, tagged, after) : title + tagged + after + (beside ? beside + 8 : 0);
    const padding = Number(style['px'] ?? (style['bg'] || style['bgh'] ? 12 : 0));
    return title + 2 * padding + (submenu && !click ? type.toggleWidth : 0);
}

export function barWidths(input: BarInput) {
    const { stores, families, design, drawn } = input;
    return input.bars.flatMap(({ storeId, groups }) => {
        const store = stores.find(one => one.id === storeId);
        const family = families.find(one => one.code === store?.family);
        const type = family?.barType;
        const first = inspectorScreens(families, stores, storeId, design)?.bars[0];
        if (!store || !family || !type || !first) {
            return [];
        }
        const measured = drawn.storeId === storeId && drawn.barRoom?.viewport === first.width
            ? drawn.barRoom.width : undefined;
        const room = measured ?? Math.min(first.width, type.maxWidth) - type.sideRoom;
        const expand = entries(input, storeId, store.code);
        const tops = input.parts.filter(part => shownOn(part.values, family.code, first.name))
            .map(part => ({ id: part.id, widths: expand(part).map(entry => entryWidth(entry, type, input)) }));
        return groups.map(({ group, leftOut }) => {
            const excluded = new Set(leftOut.map(one => one.part));
            const widths = tops.flatMap(top => excluded.has(top.id) ? [] : top.widths);
            const items = widths.length;
            const width = Math.round(widths.reduce((sum, w) => sum + w, 0) + Math.max(0, items - 1) * type.gap);
            return { storeId, group, first, room, width, items, wraps: width > room };
        });
    });
}

export type BarWidth = ReturnType<typeof barWidths>[number];
