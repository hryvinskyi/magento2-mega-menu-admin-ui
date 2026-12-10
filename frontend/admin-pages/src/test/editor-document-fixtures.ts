/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor page's document as the server prints it into the page, and the answers its two endpoints give, for
 * tests.
 *
 * A kind's description travels flat here, exactly as the server writes it: the fields of a kind are one list, each
 * row naming in `in` the record it stands inside, and the values a field offers are a list of their own, each naming
 * its field by the same `in` and its name. A kind with a field this screen cannot draw (`future`) and a kind with no
 * starting values at all (`links`, whose empty map the server's encoder writes as an empty list) are both here,
 * because both are what the island must survive.
 *
 * Each call returns a fresh copy, so a test may change what it was given.
 */

type Json = Record<string, unknown>;

/** The menu every fixture here is the editor of. */
export const MENU_ID = 7;

/**
 * The addresses the page's document gives: reading the draft, saving it, publishing it, and searching what it may
 * link to.
 */
export const EDITOR_URLS = Object.freeze({
    load: `https://admin.test/admin/hryvinskyi_mega_menu/editor/load/id/${MENU_ID}/key/l1/`,
    save: `https://admin.test/admin/hryvinskyi_mega_menu/editor/save/id/${MENU_ID}/key/s1/`,
    search: `https://admin.test/admin/hryvinskyi_mega_menu/editor/search/id/${MENU_ID}/key/f1/`,
    group: `https://admin.test/admin/hryvinskyi_mega_menu/editor/group/id/${MENU_ID}/key/g1/`,
    groupLinks: `https://admin.test/admin/hryvinskyi_mega_menu/editor/groupLinks/id/${MENU_ID}/key/g2/`,
    publish: `https://admin.test/admin/hryvinskyi_mega_menu/editor/publish/id/${MENU_ID}/key/p1/`,
});

/** The address of one of the page's endpoints, as the page's document answers it. */
export const editorUrl = (name: keyof typeof EDITOR_URLS): string => EDITOR_URLS[name];

/** The revision the draft of these fixtures was read at. */
export const DRAFT_REVISION = 4;

/** One field of a kind, with the members a test does not care about filled in. */
export function describedField(fields: Json): Json {
    return {
        in: '',
        name: 'x',
        label: 'A field',
        type: 'text',
        required: false,
        maxLength: null,
        minimum: null,
        maximum: null,
        keyField: null,
        accepts: [],
        ...fields,
    };
}

/** One value a field offers, naming the field by the record it stands inside and its name. */
export const offeredValue = (field: string, value: string, label: string, inside = ''): Json =>
    ({ in: inside, field, value, label });

/** A kind of part, with the members a test does not care about filled in. */
export function describedKind(fields: Json): Json {
    return {
        code: 'some-kind',
        label: 'Some kind',
        places: ['top'],
        placeOfChildren: null,
        submenuField: null,
        startingValues: {},
        startingChildren: [],
        fields: [],
        choices: [],
        ...fields,
    };
}

/** The items of a bar: a title per store view, what they link to, and what opens under them. */
export const describedItem = (): Json => describedKind({
    code: 'item',
    label: 'An item',
    places: ['top', 'dropdown'],
    submenuField: 'sub',
    startingValues: { link: { k: 'none' }, sub: 'none' },
    fields: [
        describedField({ name: 't', label: 'Title', type: 'titles' }),
        describedField({ name: 'link', label: 'Links to', type: 'reference', required: true, accepts: ['cat', 'url', 'none'] }),
        describedField({ name: 'sub', label: 'Opens', type: 'choice' }),
        describedField({ name: 'badge', label: 'Badge', type: 'text', maxLength: 40 }),
    ],
    choices: [
        offeredValue('sub', 'none', 'Nothing'),
        offeredValue('sub', 'drop', 'A dropdown'),
        offeredValue('sub', 'mega', 'A panel'),
    ],
});

/** A category group, whose list of subcategories is a field holding records of its own. */
export const describedCategoryGroup = (): Json => describedKind({
    code: 'cats',
    label: 'A category group',
    places: ['top', 'dropdown', 'column'],
    startingValues: { depth: 1 },
    fields: [
        describedField({ name: 'root', label: 'Over', type: 'reference', required: true, accepts: ['cat', 'root'] }),
        describedField({ name: 'sort', label: 'Order', type: 'choice' }),
        describedField({ name: 'ov', label: 'Its subcategories', type: 'records', keyField: 'cat' }),
        describedField({ in: 'ov', name: 'cat', label: 'Subcategory', type: 'reference', required: true, accepts: ['cat'] }),
        describedField({ in: 'ov', name: 'show', label: 'Shown as', type: 'choice' }),
        describedField({ in: 'ov', name: 'hide', label: 'Left out', type: 'flag' }),
    ],
    choices: [
        offeredValue('sort', 'pos', 'The catalogue’s order'),
        offeredValue('sort', 'name', 'By name'),
        offeredValue('show', 'links', 'Links', 'ov'),
        offeredValue('show', 'tiles', 'Tiles', 'ov'),
    ],
});

/** Links in a column, a kind a new part of which starts with no value of its own at all. */
export const describedLinks = (): Json => describedKind({
    code: 'links',
    label: 'Links',
    places: ['column'],
    placeOfChildren: 'block',
    // The server's encoder writes a map with no members as a list with none.
    startingValues: [],
    fields: [describedField({ name: 't', label: 'Heading', type: 'titles' })],
});

/** A kind newer than this screen: one field holds something no screen of today can draw, and a record of it. */
export const describedFutureKind = (): Json => describedKind({
    code: 'future',
    label: 'Something newer',
    places: ['column', 'orbit'],
    fields: [
        describedField({ name: 'glow', label: 'Its glow', type: 'constellation' }),
        describedField({ in: 'glow', name: 'tint', label: 'Its tint', type: 'text' }),
        describedField({ name: 't', label: 'Heading', type: 'titles' }),
    ],
    choices: [offeredValue('glow', 'dim', 'Dim'), offeredValue('t', 'any', 'Any')],
});

/** The shapes of submenu an item may open. */
export const describedSubmenus = (): Json[] => [
    { code: 'none', label: 'Nothing', places: ['top', 'dropdown'], maxDepth: null, requiredFields: [], placeOfChildren: null, startingChildren: [] },
    { code: 'drop', label: 'A dropdown', places: ['top', 'dropdown'], maxDepth: 3, requiredFields: [], placeOfChildren: 'dropdown', startingChildren: [] },
    { code: 'mega', label: 'A panel', places: ['top'], maxDepth: null, requiredFields: [], placeOfChildren: 'panel', startingChildren: ['col'] },
];

/** The kinds of reference a field may hold. */
export const describedReferences = (): Json[] => [
    {
        code: 'cat',
        label: 'A category',
        fields: [describedField({ name: 'id', label: 'The category', type: 'number', minimum: 2, required: true })],
        choices: [],
    },
    { code: 'url', label: 'An address', fields: [describedField({ name: 'u', label: 'The address', type: 'text', maxLength: 255, required: true })], choices: [] },
    { code: 'none', label: 'Nothing', fields: [], choices: [] },
];

/** The page's data: which menu is open, the draft being edited, what the admin may do, and the shop's kinds. */
export function editorData(fields: Json = {}): Json {
    return {
        menu: { id: MENU_ID, code: 'main-menu', name: 'Main menu', storeIds: [1, 2] },
        draft: { version: 31, revision: DRAFT_REVISION },
        may: { change: true, publish: true },
        headers: [],
        partKinds: [describedItem(), describedCategoryGroup(), describedLinks(), describedFutureKind()],
        submenuShapes: describedSubmenus(),
        referenceKinds: describedReferences(),
        previews: [],
        ...fields,
    };
}

/** The page's data for an admin who may see the menu but neither change nor publish it. */
export const readOnlyData = (): Json => editorData({ may: { change: false, publish: false } });

/**
 * One store view whose header the menu will show in once published, with the menu whose header it shows now.
 */
export const headerTakeover = (storeId: number, heldBy: { id: number; name: string } | null = null): Json =>
    ({ storeId, heldBy });

export const EDITOR_STORES = Object.freeze([
    { id: 1, name: 'English', home: 'https://shop.test/en/' },
    { id: 2, name: 'Deutsch', home: 'https://shop.test/de/' },
]);

/** The page's part of the island's document, as the server prints it around the page's data. */
export function editorDocument(data: unknown, phrases: Readonly<Record<string, string>>): Json {
    return {
        shell: {
            module: 'Mega Menu',
            page: 'Main menu',
            nav: [
                { code: 'menus', label: 'Menus', url: 'https://admin.test/admin/hryvinskyi_mega_menu/menus/index/', current: true },
                { code: 'settings', label: 'Settings', url: 'https://admin.test/admin/admin/system_config/edit/section/hryvinskyi_mega_menu/', current: false },
            ],
            storefront: 'https://shop.test/en/',
        },
        stores: EDITOR_STORES,
        phrases,
        urls: { ...EDITOR_URLS },
        routes: {},
        formKey: 'form-key-1',
        permissions: { menus: true, config: true },
        data,
    };
}

/** The stored draft the load answers: a bar of two items, each titled for every store view. */
export const storedBar = (): Json => ({
    v: 1,
    kids: [
        { id: 'i_bags', k: 'item', t: { '*': 'Bags' }, link: { k: 'none' }, sub: 'none' },
        { id: 'i_sale', k: 'item', t: { '*': 'Sale' }, link: { k: 'none' }, sub: 'none' },
    ],
});

/** What the load endpoint answers: the tree in the stored form the engine prints, and the revision. */
export const loadAnswer = (revision = DRAFT_REVISION, tree: unknown = storedBar()): Json =>
    ({ tree: JSON.stringify(tree), revision });

/** What an accepted save answers: the revision the next save must name. */
export const savedAnswer = (revision: number): Json => ({ revision });

/** What an accepted publish answers: the number the new live version got. */
export const publishedAnswer = (version: number): Json => ({ version });

/** What a publish of a draft that does not differ from what is live answers. */
export const nothingToPublishAnswer = (): Json => ({ refused: 'nothing_to_publish' });

/** What a save of a tree the engine will not read answers. */
export const invalidTreeAnswer = (path: string): Json => ({ refused: 'invalid_tree', path });

/** What a save against a revision someone else has moved on answers. */
export const staleDraftAnswer = (): Json => ({ refused: 'stale_draft' });

/**
 * Every phrase of the editor page, as `Model\Editor\EditorPhrases` ships them. A phrase the island asks for that is
 * not here shows as a gap in a test, which is what keeps the two sides together while the editor's wording grows.
 */
export const EDITOR_PHRASE_KEYS: readonly string[] = Object.freeze([
    'editor.loading',
    'editor.failed.title',
    'editor.failed.text',
    'editor.readOnly',
    'editor.pane.back',
    'editor.tree.title',
    'editor.tree.count.one',
    'editor.tree.count.other',
    'editor.tree.label',
    'editor.tree.hint',
    'editor.tree.empty',
    'editor.tree.previewed',
    'editor.tree.carry.picked',
    'editor.tree.carry.over',
    'editor.tree.carry.dropped',
    'editor.tree.carry.kept',
    'editor.tree.expand',
    'editor.tree.collapse',
    'editor.tree.menu.open',
    'editor.tree.menu.moveUp',
    'editor.tree.menu.moveDown',
    'editor.tree.menu.duplicate',
    'editor.tree.menu.add',
    'editor.tree.menu.addInto',
    'editor.tree.menu.delete',
    'editor.form.undescribed',
    'editor.form.required',
    'editor.form.unset',
    'editor.form.pending',
    'editor.form.titles.storeView',
    'editor.form.titles.allStoreViews',
    'editor.form.titles.empty',
    'editor.form.titles.other',
    'editor.form.titles.add',
    'editor.form.reference.incomplete',
    'editor.form.fixed.notYet',
    'editor.form.fixed.unknown',
    'editor.form.records.add',
    'editor.form.records.remove',
    'editor.form.records.empty',
    'editor.form.problem.required',
    'editor.form.problem.tooLong',
    'editor.form.problem.notNumber',
    'editor.form.problem.belowMinimum',
    'editor.form.problem.aboveMaximum',
    'editor.preview.title',
    'editor.preview.unavailable',
    'editor.preview.store',
    'editor.preview.behind',
    'editor.preview.frozen.stale',
    'editor.preview.frozen.tree',
    'editor.preview.frozen.failed',
    'editor.preview.off',
    'editor.preview.refused',
    'editor.save.sending',
    'editor.save.saved',
    'editor.save.refusedTree',
    'editor.save.stale',
    'editor.save.reload',
    'editor.save.failed',
    'editor.save.unsaved',
    'editor.save.draft',
    'editor.publish.open',
    'editor.publish.title',
    'editor.publish.text',
    'editor.publish.headers',
    'editor.publish.header.takes',
    'editor.publish.header.takesFrom',
    'editor.publish.noHeaders',
    'editor.publish.confirm',
    'editor.publish.cancel',
    'editor.publish.sending',
    'editor.publish.published',
    'editor.publish.nothingToPublish',
    'editor.publish.failed',
    'editor.refused.noSuchPart',
    'editor.refused.kindNotDescribed',
    'editor.refused.partInsideItself',
    'editor.refused.placeHoldsNoParts',
    'editor.refused.kindMayNotStandHere',
    'editor.refused.submenuMayNotOpenHere',
    'editor.refused.insideHasNowhereToStand',
    'editor.refused.fieldNotDescribed',
    'editor.place.top',
    'editor.place.dropdown',
    'editor.place.panel',
    'editor.place.column',
    'editor.place.block',
    'editor.blocks.title.panel',
    'editor.blocks.title.column',
    'editor.blocks.note.panel',
    'editor.blocks.empty',
    'editor.blocks.add.panel',
    'editor.blocks.add.column',
    'editor.blocks.choose',
    'editor.blocks.numbered',
    'editor.blocks.moveTo',
    'editor.blocks.remove',
    'editor.blocks.removeEmptyFirst',
    'editor.add.open',
    'editor.add.title',
    'editor.add.under',
    'editor.add.text',
    'editor.add.search.label',
    'editor.add.search.placeholder',
    'editor.add.search.prompt',
    'editor.add.search.searching',
    'editor.add.search.none',
    'editor.add.search.failed',
    'editor.add.search.more',
    'editor.add.inMenu',
    'editor.add.way',
    'editor.add.added',
    'editor.add.nowhere',
    'editor.add.kinds.title',
    'editor.add.kinds.add',
    'editor.add.own.title',
    'editor.add.own.text',
    'editor.add.own.add',
    'editor.group.title',
    'editor.group.inStore',
    'editor.group.reading',
    'editor.group.failed',
    'editor.group.empty',
    'editor.group.ownTitle',
    'editor.group.hide',
    'editor.group.show',
    'editor.group.leftOutSummary',
    'editor.group.leftOut.notInMenus',
    'editor.group.leftOut.nothingToBuy',
    'editor.group.leftOut.leftOutByHand',
    'editor.group.leftOut.hasItemOfItsOwn',
    'editor.group.leftOut.beyondTheLimit',
    'editor.group.leftOut.other',
    'editor.group.convert.open',
    'editor.group.convert.question',
    'editor.group.convert.confirm',
    'editor.group.convert.keep',
    'editor.group.convert.failed',
    'editor.group.convert.onlyInColumn',
]);

/** A phrase as these tests word it: its key, then its placeholders, so filled values show after the key. */
export const editorWording = (key: string): string => `${key} %1 %2 %3`;

/** Every phrase of the page, worded as these tests word them. */
export const editorPhrases = (): Readonly<Record<string, string>> =>
    Object.fromEntries(EDITOR_PHRASE_KEYS.map((key) => [key, editorWording(key)]));
