/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Reads the Menus page's document as the server prints it into the page and answers it from its `content` address:
 * `{"menus", "headers", "upcoming", "seeds", "may", "editor", "import": {"maxBytes"}, …}`; and the store views the page
 * is printed with when the menus could not be read, `{"unavailable": true, "stores": […]}`. The only file that knows
 * those shapes; nothing is cast, and the first wrong value throws a `ContractError` naming its path, so a half-read
 * list never reaches the page.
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
    MENU_STATUSES,
    NEXT_CODES,
    NOTE_CODES,
    PLACE_CODES,
    PROPOSAL_STATES,
    SWITCH_CODES,
    type BarEntry,
    type ChecksFound,
    type LiveFact,
    type MenuName,
    type MenuRow,
    type MenusData,
    type NextFact,
    type Seed,
    type ServedStore,
    type StoreHeader,
    type StoreNote,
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
        day: text(fields['day'], at(path, 'day')),
        time: text(fields['time'], at(path, 'time')),
    };
}

function storeNote(value: unknown, path: string): StoreNote {
    const fields = record(value, path);
    return {
        code: oneOf(NOTE_CODES, fields['code'], at(path, 'code')),
        name: text(fields['name'], at(path, 'name')),
        date: text(fields['date'], at(path, 'date')),
        stores: items(fields['stores'], at(path, 'stores'), filledText),
    };
}

function checksFound(value: unknown, path: string): ChecksFound {
    const fields = record(value, path);
    return {
        count: wholeNumber(fields['count'], at(path, 'count')),
        links: wholeNumber(fields['links'], at(path, 'links')),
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
        status: oneOf(MENU_STATUSES, fields['status'], at(path, 'status')),
        changes: wholeNumber(fields['changes'], at(path, 'changes')),
        checks: nullable(fields['checks'], at(path, 'checks'), checksFound),
        proposal: oneOf(PROPOSAL_STATES, fields['proposal'], at(path, 'proposal')),
        place: {
            code: oneOf(PLACE_CODES, place['code'], at(at(path, 'place'), 'code')),
            stores: items(place['stores'], at(at(path, 'place'), 'stores'), servedStore),
        },
        bar: nullable(fields['bar'], at(path, 'bar'), (bar, here) => items(bar, here, barEntry)),
        line: {
            live: nullable(line['live'], at(at(path, 'line'), 'live'), liveFact),
            next: nullable(line['next'], at(at(path, 'line'), 'next'), nextFact),
            changed: {
                on: text(changed['on'], at(at(at(path, 'line'), 'changed'), 'on')),
                by: text(changed['by'], at(at(at(path, 'line'), 'changed'), 'by')),
            },
        },
        notes: items(fields['notes'], at(path, 'notes'), storeNote),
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
        active: bool(fields['active'], at(path, 'active')),
        enabled: bool(fields['enabled'], at(path, 'enabled')),
        menu: nullable(fields['menu'], at(path, 'menu'), menuName),
    };
}

function upcoming(value: unknown, path: string): Upcoming {
    const fields = record(value, path);
    return {
        menu: menuName(fields['menu'], at(path, 'menu')),
        code: oneOf(SWITCH_CODES, fields['code'], at(path, 'code')),
        name: text(fields['name'], at(path, 'name')),
        day: filledText(fields['day'], at(path, 'day')),
        time: filledText(fields['time'], at(path, 'time')),
        follows: bool(fields['follows'], at(path, 'follows')),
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
        versions: nullable(fields['versions'], at(path, 'versions'), filledText),
        suggestions: nullable(fields['suggestions'], at(path, 'suggestions'), filledText),
        create: bool(fields['create'], at(path, 'create')),
        ai: bool(fields['ai'], at(path, 'ai')),
        defaultStoreId: wholeNumber(fields['defaultStoreId'], at(path, 'defaultStoreId')),
        catalogue: items(fields['catalogue'], at(path, 'catalogue'), (value, here) => {
            const store = record(value, here);
            return {
                id: wholeNumber(store['id'], at(here, 'id')),
                count: nullable(store['count'], at(here, 'count'), wholeNumber),
                leftOut: nullable(store['leftOut'], at(here, 'leftOut'), wholeNumber),
            };
        }),
        importLimit: wholeNumber(transfer['maxBytes'], at(at(path, 'import'), 'maxBytes')),
    };
}

/** The store views the page was printed with in place of menus it could not read. */
export function parseUnavailable(value: unknown, path: string): readonly ServedStore[] {
    return items(record(value, path)['stores'], at(path, 'stores'), servedStore);
}
