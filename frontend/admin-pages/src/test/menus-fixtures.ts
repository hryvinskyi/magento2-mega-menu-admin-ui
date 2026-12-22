/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page's data as the server prints it into the page and answers it from its `content` address, for tests:
 * four menus by name — one placed by a widget with a campaign live, one live in the header three changes ahead, one
 * placed in no store view, one never published that waits for the header — with the store views' headers and one
 * switch coming up; and the page document the server prints around it. Each call returns a fresh copy, so a test may
 * change what it was given.
 */

export const CONTENT_URL = 'https://admin.test/admin/hryvinskyi_mega_menu/menus/content/key/c1/';

/** The addresses the page's document gives: reading the menus again and their drafts' bars, and each action on a menu. */
export const URLS = Object.freeze({
    content: CONTENT_URL,
    bars: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/bars/key/b1/',
    create: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/create/key/n1/',
    rename: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/rename/key/r1/',
    duplicate: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/duplicate/key/d1/',
    delete: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/delete/key/x1/',
    export: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/export/key/e1/',
    importPreview: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/importPreview/key/p1/',
    importCommit: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/importCommit/key/i1/',
});

/** The largest file the page lets an admin import, in bytes: the engine's limit, 2 MiB. */
export const IMPORT_LIMIT = 2 * 1024 * 1024;

/** The address of one of the page's endpoints, as the page's document answers it. */
export const menusUrl = (name: keyof typeof URLS): string => URLS[name];

type Json = Record<string, unknown>;

/** A store view a menu serves, with the label of its theme family. */
export const served = (id: number, name: string, theme: string | null): Json => ({ id, name, theme });

/** A row's next moment: every member present, the ones its sentence does not use empty. */
export const next = (code: string, name = '', day = '', time = ''): Json => ({ code, name, day, time });

/** What a store view shows in place of a published menu: every member present, the ones unused empty. */
export const note = (code: string, fields: Json = {}): Json => ({ code, name: '', date: '', stores: [], ...fields });

/** A menu's row with the members a test does not care about filled in. */
export function menuRow(fields: Json): Json {
    return {
        id: 9,
        name: 'Some menu',
        code: 'some-menu',
        status: 'draft',
        changes: 0,
        checks: { count: 0, links: 0 },
        proposal: 'none',
        place: { code: 'header', stores: [] },
        bar: [],
        line: {
            live: { code: 'never', name: '', date: '' },
            next: next('notPlaced'),
            changed: { on: '18 Nov', by: 'admin' },
        },
        notes: [],
        may: { rename: true, duplicate: true, delete: true },
        ...fields,
    };
}

/** Placed by a widget in two store views of two themes, a campaign live and ending, one change not published. */
export const footerLinks = (): Json => menuRow({
    id: 3,
    name: 'Footer links',
    code: 'footer-links',
    status: 'live',
    changes: 1,
    place: { code: 'manual', stores: [served(1, 'English', 'Linen-based'), served(4, 'Trade', 'Slate-based')] },
    bar: [{ title: 'About' }, { title: 'Care guide' }],
    line: {
        live: { code: 'campaign', name: 'Black Friday', date: '27 Nov' },
        next: next('regular', '', 'Tue 1 Dec', '00:00'),
        changed: { on: '16 Nov', by: 'olena' },
    },
});

/** Live in the header of two store views of one theme, three changes ahead, a campaign taking over next. */
export const mainMenu = (): Json => menuRow({
    id: 1,
    name: 'Main menu',
    code: 'main-menu',
    status: 'live',
    changes: 3,
    place: { code: 'header', stores: [served(1, 'English', 'Linen-based'), served(2, 'Deutsch', 'Linen-based')] },
    bar: [{ title: 'Bags' }, { title: 'Accessories' }, { title: 'Sale' }],
    line: {
        live: { code: 'regular', name: '', date: '3 Nov' },
        next: next('takesOver', 'Black Friday', 'Fri 27 Nov', '00:00'),
        changed: { on: '17 Nov', by: 'anna' },
    },
});

/** Never published and placed in no store view, with nothing in its bar. */
export const spareMenu = (): Json => menuRow({
    id: 4,
    name: 'Spare menu',
    code: 'spare-menu',
    place: { code: 'header', stores: [] },
    bar: [],
    line: {
        live: { code: 'never', name: '', date: '' },
        next: next('notPlaced'),
        changed: { on: '18 Nov', by: 'admin' },
    },
});

/** A draft: never published, waiting to take over the header of one store view. */
export const winterMenu = (): Json => menuRow({
    id: 2,
    name: 'Winter menu',
    code: 'winter-menu',
    place: { code: 'header', stores: [served(3, 'Polski', 'Slate-based')] },
    bar: [{ title: 'New in' }, { title: 'Gifts' }],
    line: {
        live: { code: 'never', name: '', date: '' },
        next: next('willTakeOver'),
        changed: { on: '18 Nov', by: 'admin' },
    },
});

/** Each store view with the menu its header shows: two the main menu, two the theme's own. */
export const headers = (): Json[] => [
    { id: 1, name: 'English', theme: 'Linen-based', active: true, enabled: true, menu: { id: 1, name: 'Main menu' } },
    { id: 2, name: 'Deutsch', theme: 'Linen-based', active: true, enabled: true, menu: { id: 1, name: 'Main menu' } },
    { id: 3, name: 'Polski', theme: 'Slate-based', active: true, enabled: true, menu: null },
    { id: 4, name: 'Trade', theme: null, active: true, enabled: true, menu: null },
];

/** One switch coming up: a campaign taking over the main menu. */
export const upcoming = (): Json[] => [
    { menu: { id: 1, name: 'Main menu' }, code: 'takesOver', name: 'Black Friday', day: 'Fri 27 Nov', time: '00:00', follows: false },
];

/** What a new menu can start from, in the order offered: the catalogue (recommended), a copy of a menu, nothing. */
export const seeds = (): Json[] => [
    { code: 'catalogue', label: 'The catalogue, as the theme shows it', recommended: true },
    { code: 'copy', label: 'A copy of a menu', recommended: false },
    { code: 'empty', label: 'Nothing', recommended: false },
];

/** The page's data: the four menus by name, the headers, one switch ahead, the seeds; this admin may change menus. */
export function menusData(fields: Json = {}): Json {
    return {
        menus: [footerLinks(), mainMenu(), spareMenu(), winterMenu()],
        headers: headers(),
        upcoming: upcoming(),
        seeds: seeds(),
        may: { change: true },
        editor: null,
        versions: null,
        suggestions: null,
        defaultStoreId: 1,
        catalogue: [{ id: 1, count: 6, leftOut: 0 }, { id: 3, count: 0, leftOut: 0 }],
        ai: false,
        create: false,
        import: { maxBytes: IMPORT_LIMIT },
        ...fields,
    };
}

/** A shop with no menu: every header shows the theme's own menu and nothing is scheduled. */
export const noMenuData = (): Json => menusData({
    menus: [],
    headers: headers().map((header) => ({ ...header, menu: null })),
    upcoming: [],
});

/** What the page is printed with when the server could not read the menus: the store views with their themes. */
export const unavailable = (): Json =>
    ({ unavailable: true, stores: headers().map(({ id, name, theme }) => ({ id, name, theme })) });

export const STORES = Object.freeze([
    { id: 1, name: 'English', home: 'https://shop.test/en/' },
    { id: 2, name: 'Deutsch', home: 'https://shop.test/de/' },
    { id: 3, name: 'Polski', home: 'https://shop.test/pl/' },
    { id: 4, name: 'Trade', home: 'https://shop.test/trade/' },
]);

/** The page's part of the island's document, as the server prints it around the page's data. */
export function menusDocument(data: unknown, phrases: Readonly<Record<string, string>>): Json {
    return {
        shell: {
            module: 'Mega Menu',
            page: 'Menus',
            nav: [
                { code: 'menus', label: 'Menus', url: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/index/', current: true },
                { code: 'versions', label: 'Versions', url: 'https://admin.test/admin/hryvinskyi_mega_menu/versions/index/', current: false },
                { code: 'settings', label: 'Settings', url: 'https://admin.test/admin/admin/system_config/edit/section/hryvinskyi_mega_menu/', current: false },
            ],
            storefront: 'https://shop.test/en/',
        },
        stores: STORES,
        phrases,
        urls: { ...URLS },
        routes: {},
        formKey: 'form-key-1',
        permissions: { menus: true, config: true },
        data,
    };
}

/** A successful action's answer: the page's fresh data, with the members the action adds. */
export const answered = (data: Json, fields: Json = {}): Json => ({ document: data, ...fields });

/** An action the engine refused: the reason's code, and the identifier it concerns ('' when none). */
export const refusal = (refused: string, identifier = ''): Json => ({ refused, identifier });

/** The page's data after a menu was added to it. */
export const withMenu = (data: Json, row: Json): Json => {
    const menus = data['menus'];
    return { ...data, menus: [...(Array.isArray(menus) ? menus : []), row] };
};

/** The text of an export file, as an admin's browser reads it. */
export const EXPORT_TEXT = '{"mega_menu_export":1,"shop":"staging.example.com","menus":[]}';

/** A link of a file to a thing this shop does not have: a category under Sale, best left out, unless told otherwise. */
export const missingLink = (fields: Json): Json => ({
    key: 'cat:outlet',
    kind: 'cat',
    label: 'outlet',
    usedIn: ['Sale › “Outlet”'],
    address: '/outlet.html',
    suggested: 'leave_out',
    submenu: false,
    block: false,
    holders: [],
    ...fields,
});

/**
 * What the server reads in an export file: one menu with three versions, ten items in its bar (three with a submenu)
 * and 41 links, two of them to things this shop does not have — a category linked from the submenu of Sale, best left
 * out, and a CMS page the item About leads to, best kept as an address; the shop it was exported from, and the day,
 * worded for the admin. `undated` names the campaigns that lose their dates.
 */
export const previewAnswer = (undated: readonly string[] = []): Json => ({
    menus: [{
        name: 'Main menu',
        code: 'main-menu',
        versions: ['Regular menu', 'Black Friday', 'Christmas gifting'],
        undated: [...undated],
        bar: 10,
        withSubmenu: 3,
        links: 41,
        found: 39,
    }],
    missing: [
        missingLink({ holders: [{ title: 'Sale', links: [] }] }),
        missingLink({
            key: 'cms:lookbook-ss27',
            kind: 'cms',
            label: 'lookbook-ss27',
            usedIn: ['About'],
            address: '/lookbook-ss27',
            suggested: 'keep_address',
        }),
    ],
    shop: 'staging.linden-co.example',
    exported: '16 Nov 2026',
});

/** The server's refusal of a file that is not a menu export: the member the file starts with. */
export const notExport = (firstMember: string): Json => ({ refused: 'not_export', firstMember });

/** The server's refusal of a menu export with a fault: what is wrong, worded for the admin, and where in the file. */
export const invalidExport = (reason: string, path: string): Json => ({ refused: 'invalid', reason, path });

/** The server's answer to an import: the page's fresh data, the menus created, and the links that arrived. */
export const importedAnswer = (data: Json, links = 40): Json =>
    ({ document: data, menus: [{ name: 'Main menu (imported)', versions: 3 }], links });

/** The imported menu as the list shows it afterwards: a draft placed in no store view. */
export const importedMenu = (): Json => menuRow({ id: 8, name: 'Main menu (imported)', code: 'main-menu-2' });
