/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** The Overview's document as the server prints it: a shop of two store views, whose first menu has something on every line of the desk. */
export const moment = (day: string, time = '00:00', at = '2026-11-27 00:00:00') =>
    ({ at, date: day.replace(/^\w+ /, ''), day, time });

const now = {
    kind: 'regular', name: '', number: 14, since: moment('Tue 3 Nov'), until: null, current: true, items: 6, links: 17,
    follow: { bar: 0, names: true, under: ['Bags'], products: false }, preview: 'https://shop.test/preview',
};
const tree = (title: string) => JSON.stringify({ v: 1, kids: [{ id: 'a', k: 'item', t: { '*': title } }] });

export const overviewData = {
    first: false, store: 1, kept: 0, storeCode: 'en',
    shops: [],
    views: [
        { id: 1, name: 'English', theme: 'Classic', menu: { id: 7, name: 'Main' }, now },
        { id: 2, name: 'Deutsch', theme: null, menu: { id: 9, name: 'Outlet' },
            now: { ...now, items: 3, links: 5, preview: 'https://shop.test/outlet' } },
    ],
    menu: { id: 7, name: 'Main', placed: true },
    live: { kind: 'regular', name: '', number: 14, since: moment('Tue 3 Nov') },
    course: [
        { kind: 'campaign', name: 'Black Friday', at: moment('Fri 27 Nov'), days: 9, returns: false },
        { kind: 'regular', name: '', at: moment('Tue 1 Dec'), days: 13, returns: true },
    ],
    campaigns: [{ id: 5, name: 'Black Friday', day: 'Fri 27 Nov', days: 9, live: false }],
    hidden: [{ kind: 'cms', state: 'off', name: 'Care guide', at: null, ago: null, views: [], kept: false, version: null,
        places: [{ item: 'Bags', under: null }] }],
    findings: [{ title: 'The banner “Sale” has no alternative text', detail: 'In Black Friday.', version: 5 }],
    bars: [], fixes: [], fonts: [], groups: [],
    draft: {
        saved: moment('Tue 17 Nov'), published: true, placementChanged: false, tree: tree('Purses'), base: tree('Bags'),
        linked: [], baseLinked: [], design: [],
        changes: [{ kind: 'changed', partId: 'a', holderId: '', position: 0,
            fields: [{ field: 't', before: '{"*":"Bags"}', after: '{"*":"Purses"}' }] }],
    },
    partKinds: [],
    ideas: { own: 2, drafted: 0, store: 2, kinds: [] },
    clicks: { total: 25, phones: 10, top: 'Bags', hits: 15, previous: 20 },
    setup: [{ label: 'Pictures in panels', value: 'Loaded when a panel opens' }],
};

/** A desk with nothing on it: every check passes, the draft is what is live, and nothing is suggested. */
export const calmDesk = {
    hidden: [], findings: [], ideas: null, draft: { ...overviewData.draft, changes: [], tree: tree('Bags') },
};
