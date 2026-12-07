/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Reads the Menus page's document as the server prints it into the page and answers it from its `content` address:
 * `{"menus", "headers", "upcoming", "seeds", "may", "editor", "import": {"maxBytes"}}`. The only file that knows that shape; nothing is cast,
 * and the first wrong value throws a `ContractError` naming its path, so a half-read list never reaches the page.
 */
import {
    at,
    bool,
    filledText,
    items,
    nullable,
    oneOf,
    record,
    text,
    wholeNumber,
} from '@hryvinskyi/admin-ui';
import {
    LIVE_CODES,
    NEXT_CODES,
    PLACE_CODES,
    SWITCH_CODES,
    type BarEntry,
    type LiveFact,
    type MenuName,
    type MenuRow,
    type MenusData,
    type NextFact,
    type Seed,
    type ServedStore,
    type StoreHeader,
    type Upcoming,
} from '../domain/model.ts';

function menuName(value: unknown, path: string): MenuName {
    const fields = record(value, path);
    return { id: wholeNumber(fields['id'], at(path, 'id')), name: filledText(fields['name'], at(path, 'name')) };
}

function servedStore(value: unknown, path: string): ServedStore {
    const fields = record(value, path);
    return {
        id: wholeNumber(fields['id'], at(path, 'id')),
        name: filledText(fields['name'], at(path, 'name')),
        theme: nullable(fields['theme'], at(path, 'theme'), filledText),
    };
}

function barEntry(value: unknown, path: string): BarEntry {
    const fields = record(value, path);
    return { title: text(fields['title'], at(path, 'title')) };
}

function liveFact(value: unknown, path: string): LiveFact {
    const fields = record(value, path);
    return {
        code: oneOf(LIVE_CODES, fields['code'], at(path, 'code')),
        name: text(fields['name'], at(path, 'name')),
        date: text(fields['date'], at(path, 'date')),
    };
}

function nextFact(value: unknown, path: string): NextFact {
    const fields = record(value, path);
    return {
        code: oneOf(NEXT_CODES, fields['code'], at(path, 'code')),
        name: text(fields['name'], at(path, 'name')),
        number: nullable(fields['number'], at(path, 'number'), wholeNumber),
        day: text(fields['day'], at(path, 'day')),
        time: text(fields['time'], at(path, 'time')),
    };
}

function menuRow(value: unknown, path: string): MenuRow {
    const fields = record(value, path);
    const place = record(fields['place'], at(path, 'place'));
    const line = record(fields['line'], at(path, 'line'));
    const changed = record(line['changed'], at(at(path, 'line'), 'changed'));
    const may = record(fields['may'], at(path, 'may'));
    return {
        id: wholeNumber(fields['id'], at(path, 'id')),
        name: filledText(fields['name'], at(path, 'name')),
        code: filledText(fields['code'], at(path, 'code')),
        live: bool(fields['live'], at(path, 'live')),
        changes: wholeNumber(fields['changes'], at(path, 'changes')),
        place: {
            code: oneOf(PLACE_CODES, place['code'], at(at(path, 'place'), 'code')),
            stores: items(place['stores'], at(at(path, 'place'), 'stores'), servedStore),
        },
        bar: items(fields['bar'], at(path, 'bar'), barEntry),
        line: {
            live: liveFact(line['live'], at(at(path, 'line'), 'live')),
            next: nextFact(line['next'], at(at(path, 'line'), 'next')),
            changed: {
                on: text(changed['on'], at(at(at(path, 'line'), 'changed'), 'on')),
                by: text(changed['by'], at(at(at(path, 'line'), 'changed'), 'by')),
            },
        },
        may: {
            rename: bool(may['rename'], at(at(path, 'may'), 'rename')),
            duplicate: bool(may['duplicate'], at(at(path, 'may'), 'duplicate')),
            delete: bool(may['delete'], at(at(path, 'may'), 'delete')),
        },
    };
}

function storeHeader(value: unknown, path: string): StoreHeader {
    const fields = record(value, path);
    return {
        id: wholeNumber(fields['id'], at(path, 'id')),
        name: filledText(fields['name'], at(path, 'name')),
        theme: nullable(fields['theme'], at(path, 'theme'), filledText),
        menu: nullable(fields['menu'], at(path, 'menu'), menuName),
    };
}

function upcoming(value: unknown, path: string): Upcoming {
    const fields = record(value, path);
    return {
        menu: menuName(fields['menu'], at(path, 'menu')),
        code: oneOf(SWITCH_CODES, fields['code'], at(path, 'code')),
        name: text(fields['name'], at(path, 'name')),
        number: nullable(fields['number'], at(path, 'number'), wholeNumber),
        day: filledText(fields['day'], at(path, 'day')),
        time: filledText(fields['time'], at(path, 'time')),
    };
}

function seed(value: unknown, path: string): Seed {
    const fields = record(value, path);
    return {
        code: filledText(fields['code'], at(path, 'code')),
        label: filledText(fields['label'], at(path, 'label')),
        recommended: bool(fields['recommended'], at(path, 'recommended')),
    };
}

/** The page's document; the first wrong value throws a `ContractError`. */
export function parseMenusData(value: unknown, path: string): MenusData {
    const fields = record(value, path);
    const may = record(fields['may'], at(path, 'may'));
    const transfer = record(fields['import'], at(path, 'import'));
    return {
        menus: items(fields['menus'], at(path, 'menus'), menuRow),
        headers: items(fields['headers'], at(path, 'headers'), storeHeader),
        upcoming: items(fields['upcoming'], at(path, 'upcoming'), upcoming),
        seeds: items(fields['seeds'], at(path, 'seeds'), seed),
        may: { change: bool(may['change'], at(at(path, 'may'), 'change')) },
        editor: nullable(fields['editor'], at(path, 'editor'), filledText),
        importLimit: wholeNumber(transfer['maxBytes'], at(at(path, 'import'), 'maxBytes')),
    };
}
