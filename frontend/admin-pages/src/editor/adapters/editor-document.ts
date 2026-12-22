/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor page's document: the module's frame, the page's phrases, the addresses of the endpoints of the menu
 * being edited (`load`, `save`, `publish`, `search`, and `group` with `groupLinks` for one category group) and of
 * the menu's page of versions, and the page's own facts — which menu is open, which draft of it is edited with the
 * revision a save must name, which version is open and the versions there are to open, how many changes the open one
 * holds against what is live, whether this admin may change it and whether they may publish it, what every kind of the shop says about itself, the signed
 * address of the preview for each store view the menu serves, and what publishing would change about the headers of
 * store views. Beside them, what the menu's Design and placement are drawn from: the store views it may be placed in
 * with their theme family and the menu holding their header, the theme families, the named accents, when the shop
 * loads a panel's pictures, and what is live now, since when and by whom; and what the part's rules and the view of
 * the preview draw from: the media browser, the customer groups and the pages a preview can open in each store view.
 *
 * Every field is read, nothing is cast: the first wrong one stops the read with the place of it, and the page shows
 * its own failure line rather than a screen that saves against a revision nobody answered. What the admin may do is
 * the document's to say and the screen's to draw from; every endpoint asks the admin's permission again, so nothing
 * here decides anything.
 */
import {
    at,
    bool,
    filledText,
    finite,
    items,
    nullable,
    oneOf,
    parsePageDocument,
    record,
    text,
    wholeNumber,
    type PageDocument,
} from '@hryvinskyi/admin-ui';
import type { StorePreview } from '../application/preview.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { knownThing, menuVersion, pendingTime, wordedMoment } from '../../shared/adapters/version.ts';
import { changeCount, readChanges } from '../../shared/adapters/changes.ts';
import { askedPublish, namedMenu, parseHeaderTakeover } from '../../shared/adapters/publication.ts';
import type { AskedPublish, HeaderTakeover, NamedMenu } from '../../shared/domain/publication.ts';
import type { LiveVersion, MenuVersion, WordedMoment } from '../domain/menu-versions.ts';
import type { WordedStore } from '../domain/part-title.ts';
import type { KnownThing } from '../domain/linked-things.ts';
import type { MenuDesign } from '../domain/menu-design.ts';
import type { Placement } from '../domain/placement.ts';
import type { BarType, Breakpoint, FamilyColours, ThemeFamily } from '../domain/theme-family.ts';
import { parseDescriptions } from './described-kinds.ts';
import { readDesign, readPlacement } from './domain-places.ts';

export type EditorEndpointName =
    | 'load'
    | 'save'
    | 'publish'
    | 'saveCampaign' | 'scheduleCampaign' | 'publishCancel'
    | 'askPublish' | 'askPublishCancel'
    | 'search'
    | 'group'
    | 'groupLinks'
    | 'ruleVocabulary'
    | 'whoSees'
    | 'previewAddress'
    | 'previewDraft'
    | 'checks'
    | 'barParts'
    | 'picture'
    | 'catalogue'
    | 'rightNow'
    | 'filterValues'
    | 'icons'
    | 'icon'
    | 'versions';

/** The menu the editor is open on. */
export interface EditorMenu {
    readonly id: number;
    /** The identifier a widget or a layout refers to the menu by. */
    readonly code: string;
    readonly name: string;
    /** The store views the menu is edited for, in the shop's order. */
    readonly storeIds: readonly number[];
}

/** The version being edited, and the revision a save of it must name. */
export interface EditorDraft {
    readonly version: number;
    readonly revision: number;
}

/** A store view the menu may be placed in. */
export interface EditorStore extends WordedStore {
    readonly id: number;
    readonly name: string;
    /** The code of the theme family its theme belongs to; null when it belongs to none. */
    readonly family: string | null;
    /** The widths its theme gives the family's breakpoints; without any, the family's own hold. */
    readonly breakpoints?: readonly Breakpoint[];
    /** Another menu shown in its header now; null when no other menu is. */
    readonly heldBy: NamedMenu | null;
    /** The date it is in the store view's own time zone, as `Y-m-d`. */
    readonly today: string;
}

/** A colour of the shop's own list of accents. */
export interface AccentSwatch {
    readonly name: string;
    /** A # and six hex digits. */
    readonly value: string;
}

/** When the shop loads the pictures of a panel, which a Design that leaves it to the store follows. */
export const PICTURE_MOMENTS = ['open', 'page'] as const;

export type PictureMoment = (typeof PICTURE_MOMENTS)[number];

/** When a submenu reaches the visitor: written with the page, or fetched when one is first needed. */
export const SUBMENU_MOMENTS = ['page', 'needed'] as const;

export type SubmenuMoment = (typeof SUBMENU_MOMENTS)[number];

/** The pages a preview can open in one store view. */
export interface StorePages {
    readonly storeId: number;
    readonly pages: readonly PreviewPage[];
}

/** The Design and the placement the menu shows now. */
export interface LiveMenu {
    readonly design: MenuDesign;
    readonly placement: Placement;
}

/** A customer group, by its id and its code. */
export interface CustomerGroup {
    readonly id: number;
    readonly code: string;
}

/** A page of the store a preview can open, and what of the shop it is. */
export interface PreviewPage {
    readonly value: string;
    readonly label: string;
    readonly visit: {
        readonly pageType: string;
        readonly categoryId: number | null;
        readonly cmsPage: string | null;
    };
}

/** What the editor's screen is drawn from. */
export interface EditorFacts {
    readonly menu: EditorMenu;
    readonly selectedStore: number | null;
    readonly draft: EditorDraft;
    /** The version open on the screen: the draft, unless the address names a campaign. */
    readonly version: MenuVersion;
    /** The versions the editor offers to open: the draft first, then each campaign not over yet. */
    readonly versions: readonly MenuVersion[];
    /** How many changes the open version holds against what is live, as the server counts them. */
    readonly changed: number;
    readonly now: WordedMoment;
    readonly zone: string;
    readonly pending: WordedMoment | null;
    /** The request to publish that stands on the draft; null when nobody asked. */
    readonly asked: AskedPublish | null;
    /** How many top-level categories the shop's catalogue shows; null once the menu is live, or uncounted. */
    readonly topCategories: number | null;
    /** Whether this admin may change the menu. */
    readonly mayChange: boolean;
    /** Whether this admin may make the menu's draft live. */
    readonly mayPublish: boolean;
    readonly descriptions: Descriptions;
    /** The signed address of the preview for each store view the menu serves; none when the shop has no preview. */
    readonly previews: readonly StorePreview[];
    /** What the stored draft links to, as each store view the menu serves names it. */
    readonly linked: readonly KnownThing[];
    /** The headers publishing the menu would take; none when publishing it changes no store view's header. */
    readonly headers: readonly HeaderTakeover[];
    /** The store views the menu may be placed in, in the shop's order. */
    readonly stores: readonly EditorStore[];
    readonly families: readonly ThemeFamily[];
    readonly accentSwatches: readonly AccentSwatch[];
    /** When the shop loads a panel's pictures in the menu's first store view. */
    readonly pictureLoading: PictureMoment;
    /** When the shop's submenus reach a visitor of the menu's first store view. */
    readonly submenuLoading: SubmenuMoment;
    /** What is live now; null for a menu never published. */
    readonly live: LiveMenu | null;
    /** Which version is live now, since when and who published it; null for a menu never published. */
    readonly liveVersion: LiveVersion | null;
    /** The address of the shop's media browser; null when this admin may not open it. */
    readonly mediaBrowserUrl: string | null;
    /** The customer groups of the shop, guests first. */
    readonly customerGroups: readonly CustomerGroup[];
    /** The group the view of the preview starts as. */
    readonly defaultCustomerGroup: number;
    /** The pages a preview can open, in each store view the menu serves. */
    readonly pages: readonly StorePages[];
}

/** The pages a preview can open in one store view; none for a store view the document lists none for. */
export const pagesIn = (pages: readonly StorePages[], storeId: number | null): readonly PreviewPage[] =>
    pages.find((list) => list.storeId === storeId)?.pages ?? [];

export type EditorDocument = PageDocument<EditorEndpointName, never, EditorFacts>;

const editorMenu = (value: unknown, path: string): EditorMenu => {
    const fields = record(value, path);

    return {
        id: wholeNumber(fields['id'], at(path, 'id')),
        code: filledText(fields['code'], at(path, 'code')),
        name: text(fields['name'], at(path, 'name')),
        storeIds: items(fields['storeIds'], at(path, 'storeIds'), wholeNumber),
    };
};

const editorDraft = (value: unknown, path: string): EditorDraft => {
    const fields = record(value, path);

    return {
        version: wholeNumber(fields['version'], at(path, 'version')),
        revision: wholeNumber(fields['revision'], at(path, 'revision')),
    };
};

/** Whether the admin may do one thing with the menu, as the document says it. */
const may = (value: unknown, path: string, name: 'change' | 'publish'): boolean =>
    bool(record(value, path)[name], at(path, name));

const storePreview = (value: unknown, path: string): StorePreview => {
    const fields = record(value, path);

    return {
        storeId: wholeNumber(fields['storeId'], at(path, 'storeId')),
        address: filledText(fields['address'], at(path, 'address')),
    };
};

const editorStore = (value: unknown, path: string): EditorStore => {
    const fields = record(value, path);

    return {
        id: wholeNumber(fields['id'], at(path, 'id')),
        code: filledText(fields['code'], at(path, 'code')),
        name: text(fields['name'], at(path, 'name')),
        family: nullable(fields['family'], at(path, 'family'), filledText),
        breakpoints: items(fields['breakpoints'] ?? [], at(path, 'breakpoints'), breakpoint),
        heldBy: nullable(fields['heldBy'], at(path, 'heldBy'), namedMenu),
        today: filledText(fields['today'], at(path, 'today')),
        locale: filledText(fields['locale'], at(path, 'locale')),
        isDefault: bool(fields['isDefault'], at(path, 'isDefault')),
    };
};

const liveVersion = (value: unknown, path: string): LiveVersion => {
    const fields = record(value, path);

    return {
        number: nullable(fields['number'], at(path, 'number'), wholeNumber),
        liveFrom: wordedMoment(fields['liveFrom'], at(path, 'liveFrom')),
        savedBy: text(fields['savedBy'], at(path, 'savedBy')),
    };
};

const breakpoint = (value: unknown, path: string): Breakpoint => {
    const fields = record(value, path);

    return { name: filledText(fields['name'], at(path, 'name')), width: wholeNumber(fields['width'], at(path, 'width')) };
};

const familyColours = (value: unknown, path: string): FamilyColours => {
    const fields = record(value, path);
    const colour = (name: keyof FamilyColours): string => filledText(fields[name], at(path, name));

    return { ink: colour('ink'), bar: colour('bar'), panel: colour('panel'), soft: colour('soft'), accent: colour('accent') };
};

function barType(value: unknown, path: string): BarType {
    const fields = record(value, path);
    const metric = (name: keyof BarType) => finite(fields[name], at(path, name));
    return {
        fontFamily: filledText(fields['fontFamily'], at(path, 'fontFamily')),
        fontUrl: nullable(fields['fontUrl'], at(path, 'fontUrl'), filledText),
        openMark: text(fields['openMark'], at(path, 'openMark')),
        outsideMark: text(fields['outsideMark'], at(path, 'outsideMark')),
        weight: metric('weight'),
        size: metric('size'),
        capsSize: metric('capsSize'),
        letterSpacing: metric('letterSpacing'),
        capsLetterSpacing: metric('capsLetterSpacing'),
        gap: metric('gap'),
        toggleWidth: metric('toggleWidth'),
        openMarkGap: metric('openMarkGap'),
        outsideMarkGap: metric('outsideMarkGap'),
        badgeBase: metric('badgeBase'),
        badgeSize: metric('badgeSize'),
        badgeWeight: metric('badgeWeight'),
        badgeLetterSpacing: metric('badgeLetterSpacing'),
        maxWidth: metric('maxWidth'),
        sideRoom: metric('sideRoom'),
    };
}

const themeFamily = (value: unknown, path: string): ThemeFamily => {
    const fields = record(value, path);

    return {
        code: filledText(fields['code'], at(path, 'code')),
        label: text(fields['label'], at(path, 'label')),
        breakpoints: items(fields['breakpoints'], at(path, 'breakpoints'), breakpoint),
        barFrom: filledText(fields['barFrom'], at(path, 'barFrom')),
        colours: familyColours(fields['colours'], at(path, 'colours')),
        barType: barType(fields['barType'], at(path, 'barType')),
    };
};

const accentSwatch = (value: unknown, path: string): AccentSwatch => {
    const fields = record(value, path);

    return { name: text(fields['name'], at(path, 'name')), value: filledText(fields['value'], at(path, 'value')) };
};

const liveMenu = (value: unknown, path: string): LiveMenu => {
    const fields = record(value, path);

    return {
        design: readDesign(fields['design'], at(path, 'design')),
        placement: readPlacement(fields['placement'], at(path, 'placement')),
    };
};

/** A part moved and edited together counts once. Each changed Design field counts separately. */
export function countChanges(value: unknown, path: string): number {
    return changeCount(readChanges(value, path));
}

const customerGroup = (value: unknown, path: string): CustomerGroup => {
    const fields = record(value, path);

    return { id: wholeNumber(fields['id'], at(path, 'id')), code: text(fields['code'], at(path, 'code')) };
};

const previewPage = (value: unknown, path: string): PreviewPage => {
    const fields = record(value, path);
    const visit = record(fields['visit'], at(path, 'visit'));
    const visitAt = (key: string): string => at(at(path, 'visit'), key);

    return {
        value: filledText(fields['value'], at(path, 'value')),
        label: text(fields['label'], at(path, 'label')),
        visit: {
            pageType: filledText(visit['pageType'], visitAt('pageType')),
            categoryId: nullable(visit['categoryId'], visitAt('categoryId'), wholeNumber),
            cmsPage: nullable(visit['cmsPage'], visitAt('cmsPage'), filledText),
        },
    };
};

const storePages = (value: unknown, path: string): StorePages => {
    const fields = record(value, path);

    return {
        storeId: wholeNumber(fields['storeId'], at(path, 'storeId')),
        pages: items(fields['pages'], at(path, 'pages'), previewPage),
    };
};

export function parseEditorFacts(value: unknown, path: string): EditorFacts {
    const fields = record(value, path);
    const menu = editorMenu(fields['menu'], at(path, 'menu'));

    return {
        menu,
        selectedStore: menu.storeIds.find(id => id === fields['selectedStore']) ?? null,
        draft: editorDraft(fields['draft'], at(path, 'draft')),
        version: menuVersion(fields['version'], at(path, 'version')),
        versions: items(fields['versions'], at(path, 'versions'), menuVersion),
        now: wordedMoment(fields['now'], at(path, 'now')),
        zone: filledText(fields['zone'], at(path, 'zone')),
        pending: pendingTime(fields['pending'], at(path, 'pending')),
        asked: nullable(fields['asked'], at(path, 'asked'), askedPublish),
        topCategories: nullable(fields['topCategories'], at(path, 'topCategories'), wholeNumber),
        changed: countChanges(fields['changes'], at(path, 'changes')),
        mayChange: may(fields['may'], at(path, 'may'), 'change'),
        mayPublish: may(fields['may'], at(path, 'may'), 'publish'),
        descriptions: parseDescriptions(value, path),
        previews: items(fields['previews'], at(path, 'previews'), storePreview),
        linked: items(fields['linked'], at(path, 'linked'), knownThing),
        headers: items(fields['headers'], at(path, 'headers'), parseHeaderTakeover),
        stores: items(fields['stores'], at(path, 'stores'), editorStore),
        families: items(fields['families'], at(path, 'families'), themeFamily),
        accentSwatches: items(fields['accentSwatches'], at(path, 'accentSwatches'), accentSwatch),
        pictureLoading: oneOf(PICTURE_MOMENTS, fields['pictureLoading'], at(path, 'pictureLoading')),
        submenuLoading: oneOf(SUBMENU_MOMENTS, fields['submenuLoading'], at(path, 'submenuLoading')),
        live: nullable(fields['live'], at(path, 'live'), liveMenu),
        liveVersion: nullable(fields['live'], at(path, 'live'), liveVersion),
        mediaBrowserUrl: nullable(fields['mediaBrowserUrl'], at(path, 'mediaBrowserUrl'), filledText),
        customerGroups: items(fields['customerGroups'], at(path, 'customerGroups'), customerGroup),
        defaultCustomerGroup: wholeNumber(fields['defaultCustomerGroup'], at(path, 'defaultCustomerGroup')),
        pages: items(fields['pages'], at(path, 'pages'), storePages),
    };
}

export const parseEditorDocument = (value: unknown): EditorDocument => parsePageDocument(value, {
    urls: [
        'load',
        'save',
        'publish', 'saveCampaign', 'scheduleCampaign', 'publishCancel',
        'askPublish', 'askPublishCancel',
        'search',
        'group',
        'groupLinks',
        'ruleVocabulary',
        'whoSees',
        'previewAddress',
        'previewDraft',
        'checks',
        'barParts',
        'picture',
        'catalogue',
        'rightNow',
        'filterValues',
        'icons',
        'icon',
        'versions',
    ],
    permissions: [],
    data: parseEditorFacts,
});
