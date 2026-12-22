/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The pane "Add to the bar": what the shop has to link to, listed before anything is typed, and a search once words
 * are. One press on a row adds it and takes the person back to the tree.
 *
 * It takes the tree's place in the column rather than standing over the page, so the storefront beside it stays
 * readable while a person looks for what to add, and its head carries the way back.
 *
 * Everything the pane adds goes into one part of the menu, which its head names, or at the end of the bar when it is
 * adding into no part. A row is pressed through the first way the menu's own model accepts it — an item of the bar, a
 * link inside a block, a group of a category's subcategories — so nothing offered here is turned down; a thing no
 * kind of that place accepts is shown as a row nobody can press and says so.
 *
 * Under no words the pane lists, in groups, what a menu can have of its own that no search of the shop finds — an
 * address, a title that leads nowhere, a group of subcategories — then the shop's categories, each named by the way
 * down to it, and its pages. Typed words leave those lists in place and narrow them to the rows whose name holds the
 * words. Nothing in this file knows what a category or a page is: the ways come from what the
 * kinds say about themselves.
 */
import type { JSX } from 'preact';
import { Button, Notice, PaneHead, TextInput, usePage, type Logger } from '@hryvinskyi/admin-ui';
import { hasMoreThings, shownThings, type AddingState } from '../application/adding.ts';
import type { Timers } from '../application/autosave.ts';
import type { FoundThing, ThingSearching } from '../application/ports.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import { addingWith, groupWay, ledInBar, waysFor, type AddingWay } from '../domain/additions.ts';
import { catalogueRows, rowsMatching, type Catalogue, type CatalogueRows } from '../domain/catalogue-rows.ts';
import { CATEGORY_GROUP_KIND } from '../domain/category-group.ts';
import { glyphOf, partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import { ADDRESS_START } from '../domain/link-choice.ts';
import { referenceGlyph } from '../domain/part-glyph.ts';
import {
    ADDRESS_FIELD,
    ADDRESS_REFERENCE_KIND,
    CATEGORY_REFERENCE_KIND,
    NO_REFERENCE_KIND,
    PAGE_REFERENCE_KIND,
} from '../domain/reference-kinds.ts';
import { REFERENCE_KIND_FIELD, type StoredObject } from '../domain/stored-values.ts';
import { referenceKey } from '../domain/linked-things.ts';
import { locate, type Tree } from '../domain/tree.ts';
import { AddGroup, AddRow } from './AddRows.tsx';
import { useLearnName, useLinked } from './linked-naming.ts';
import { useTitleView } from './title-view.ts';
import { partName } from './tree-layout.ts';
import { useAdding } from './use-adding.ts';
import { listedCatalogue, useCatalogueStanding } from './catalogue-standing.ts';
import type { CatalogueStanding } from './use-catalogue.ts';

const SEARCH = 'mega-menu-editor-add-search';
const GROUP_OWN = 'mega-menu-editor-add-own';
const GROUP_CATEGORIES = 'mega-menu-editor-add-categories';
const GROUP_PAGES = 'mega-menu-editor-add-pages';

const CATEGORIES = 'editor.add.group.categories';
const PAGES = 'editor.add.group.pages';

/** The kinds of things the shop lists whole, each with the heading of its list. */
const LISTED_KINDS: ReadonlyMap<string, string> = new Map([
    [CATEGORY_REFERENCE_KIND, CATEGORIES],
    [PAGE_REFERENCE_KIND, PAGES],
]);

/** The address a new address of one's own starts as, which stays marked until it is a whole one. */
const NEW_ADDRESS: StoredObject = { [REFERENCE_KIND_FIELD]: ADDRESS_REFERENCE_KIND, [ADDRESS_FIELD]: ADDRESS_START };

/** The reference a new title that leads nowhere starts with. */
const LEADS_NOWHERE: StoredObject = { [REFERENCE_KIND_FIELD]: NO_REFERENCE_KIND };

/** The submenu a new title that leads nowhere opens, so it has something to open. */
const OPENS = 'drop';

export interface AddPaneProps {
    readonly tree: Tree;
    /** What every kind of the shop says about itself. */
    readonly descriptions: Descriptions;
    /** The part what is added stands inside; null for the end of the bar. */
    readonly into: string | null;
    /** The store view the shop is searched and listed in; null when there is none. */
    readonly storeId: number | null;
    readonly searching: ThingSearching;
    readonly timers: Timers;
    /** Changes the menu. */
    readonly onAdd: (edit: TreeEdit) => void;
    /** Shows the menu again in place of this pane. */
    readonly onBack: () => void;
    readonly logger: Logger;
}

/** What a row needs to add what it stands for. */
interface Adder {
    readonly tree: Tree;
    readonly descriptions: Descriptions;
    /** The part what is added stands inside; null for the end of the bar. */
    readonly into: string | null;
    /** Adds the way the model accepted, and leaves the pane; the name is kept so the tree can call it by it. */
    readonly add: (way: AddingWay, learned?: { readonly reference: StoredObject; readonly name: string }) => void;
}

/** One thing of the shop, pressed to add it by the first way the menu accepts it. */
function ThingRow(props: {
    readonly adder: Adder;
    readonly reference: StoredObject;
    readonly name: string;
    readonly glyph: string;
    readonly label: string;
    readonly about: readonly string[];
    /** What the end of the row says when nothing else does. */
    readonly tag: string | null;
    readonly off: boolean;
}): JSX.Element {
    const { t } = usePage().translator;
    const { adder, reference } = props;
    const way = waysFor(adder.descriptions, adder.tree, adder.into, reference)[0] ?? null;
    const tag = way === null
        ? t('editor.add.nowhere')
        : adder.into === null && ledInBar(adder.descriptions, adder.tree, reference)
            ? t('editor.add.tag.inBar')
            : props.off ? t('editor.add.tag.off') : props.tag;

    return (
        <AddRow
            glyph={props.glyph}
            label={props.label}
            about={props.about}
            tag={tag}
            disabled={way === null}
            onPress={() => {
                if (way !== null) {
                    adder.add(way, { reference, name: props.name });
                }
            }}
        />
    );
}

/** The things of its own a menu can have that nothing of the shop leads to. */
function OwnRows({ adder }: { readonly adder: Adder }): JSX.Element | null {
    const { t } = usePage().translator;
    const { tree, descriptions, into, add } = adder;
    const address = addingWith(descriptions, tree, into, NEW_ADDRESS, { title: t('editor.add.row.address.start') });
    // A title that leads nowhere is an item of the bar that opens a submenu; under another part it would open nothing.
    const title = into === null
        ? addingWith(descriptions, tree, into, LEADS_NOWHERE, { title: t('editor.add.row.title.start'), submenu: OPENS })
        : null;
    const group = groupWay(descriptions, tree, into);
    const groupKind = partKind(descriptions, CATEGORY_GROUP_KIND);
    if (address === null && title === null && group === null) {
        return null;
    }

    return (
        <AddGroup id={GROUP_OWN} title={t('editor.add.group.own')}>
            {address === null ? null : (
                <AddRow
                    glyph={referenceGlyph(ADDRESS_REFERENCE_KIND)}
                    label={t('editor.add.row.address')}
                    about={[t('editor.add.row.address.about')]}
                    onPress={() => add(address)}
                />
            )}
            {title === null ? null : (
                <AddRow
                    glyph={referenceGlyph(NO_REFERENCE_KIND)}
                    label={t('editor.add.row.title')}
                    about={[t('editor.add.row.title.about')]}
                    onPress={() => add(title)}
                />
            )}
            {group === null ? null : (
                <AddRow
                    glyph={groupKind === null ? '' : glyphOf(groupKind)}
                    label={t('editor.add.row.group')}
                    about={[t('editor.add.row.group.about')]}
                    onPress={() => add(group)}
                />
            )}
        </AddGroup>
    );
}

/** The categories and the pages of the shop's lists, each under its heading; a list that has none draws none. */
function ListedGroups({ rows, adder }: { readonly rows: CatalogueRows; readonly adder: Adder }): JSX.Element {
    const { t, tn } = usePage().translator;

    return (
        <>
            {rows.categories.length === 0 ? null : (
                <AddGroup id={GROUP_CATEGORIES} title={t(CATEGORIES)}>
                    {rows.categories.map((row) => (
                        <ThingRow
                            key={referenceKey(row.reference)}
                            adder={adder}
                            reference={row.reference}
                            name={row.name}
                            glyph={referenceGlyph(CATEGORY_REFERENCE_KIND)}
                            label={row.label}
                            about={[]}
                            tag={tn('editor.form.reference.products', row.products)}
                            off={!row.active}
                        />
                    ))}
                </AddGroup>
            )}
            {rows.pages.length === 0 ? null : (
                <AddGroup id={GROUP_PAGES} title={t(PAGES)}>
                    {rows.pages.map((row) => (
                        <ThingRow
                            key={row.identifier}
                            adder={adder}
                            reference={row.reference}
                            name={row.label}
                            glyph={referenceGlyph(PAGE_REFERENCE_KIND)}
                            label={row.label}
                            about={[]}
                            tag={`/${row.identifier}`}
                            off={!row.active}
                        />
                    ))}
                </AddGroup>
            )}
        </>
    );
}

/** The shop's categories and pages, or why they are not there yet. */
function CatalogueGroups({ standing, adder }: { readonly standing: CatalogueStanding; readonly adder: Adder }): JSX.Element | null {
    const { t } = usePage().translator;
    if (standing.kind === 'none') {
        return null;
    }
    if (standing.kind === 'loading') {
        return <p class="mega-menu-editor__nothing" role="status">{t('editor.add.catalogue.loading')}</p>;
    }
    if (standing.kind === 'failed') {
        return <Notice tone="error">{t('editor.add.catalogue.failed')}</Notice>;
    }

    return <ListedGroups rows={catalogueRows(standing.catalogue)} adder={adder} />;
}

/** The things of one kind the shop found, under the heading its list has, or under the name of the kind. */
function FoundGroup({ kind, things, adder }: {
    readonly kind: string;
    readonly things: readonly FoundThing[];
    readonly adder: Adder;
}): JSX.Element {
    const { t } = usePage().translator;
    const listed = LISTED_KINDS.get(kind);

    return (
        <AddGroup id={`mega-menu-editor-add-${kind}`} title={listed === undefined ? things[0]?.label ?? kind : t(listed)}>
            {things.map((thing) => (
                <ThingRow
                    key={`${thing.name}:${thing.path}`}
                    adder={adder}
                    reference={thing.reference}
                    name={thing.name}
                    glyph={referenceGlyph(thing.kind)}
                    label={thing.name}
                    about={thing.path === '' ? [] : [thing.path]}
                    tag={null}
                    off={false}
                />
            ))}
        </AddGroup>
    );
}

/**
 * What the typed words find. The shop's own lists are searched as they stand on the screen, so their answer waits for
 * nothing; what the shop finds beside them, a thing of a kind that no list holds, joins them when it comes.
 */
function Found({ state, catalogue, adder, onMore }: {
    readonly state: AddingState;
    /** The shop's lists; null where the shop has not listed them, and then the shop finds everything. */
    readonly catalogue: Catalogue | null;
    readonly adder: Adder;
    readonly onMore: () => void;
}): JSX.Element {
    const { t } = usePage().translator;
    const rows = catalogue === null ? null : rowsMatching(catalogueRows(catalogue), state.words);
    const kinds = new Map<string, FoundThing[]>();
    for (const thing of shownThings(state)) {
        if (rows === null || !LISTED_KINDS.has(thing.kind)) {
            kinds.set(thing.kind, [...kinds.get(thing.kind) ?? [], thing]);
        }
    }
    const nothing = kinds.size === 0 && (rows === null || rows.categories.length + rows.pages.length === 0);

    return (
        <>
            {rows === null ? null : <ListedGroups rows={rows} adder={adder} />}
            {[...kinds].map(([kind, things]) => <FoundGroup key={kind} kind={kind} things={things} adder={adder} />)}
            {state.standing.kind === 'failed' ? <Notice tone="error">{t('editor.add.search.failed')}</Notice> : null}
            {nothing && state.standing.kind !== 'failed' ? (
                <p class="mega-menu-editor__nothing" role="status">
                    {state.standing.kind === 'found'
                        ? t('editor.add.none', state.words.trim())
                        : t('editor.add.search.searching')}
                </p>
            ) : null}
            {kinds.size > 0 && hasMoreThings(state) ? (
                <Button variant="quiet" onClick={onMore}>{t('editor.add.search.more')}</Button>
            ) : null}
        </>
    );
}

export function AddPane(props: AddPaneProps): JSX.Element {
    const { tree, descriptions, into, storeId, searching, timers, onAdd, onBack, logger } = props;
    const { t } = usePage().translator;
    const linked = useLinked();
    const view = useTitleView().code;
    const learn = useLearnName();
    const { state, actions } = useAdding({ searching, timers, storeId }, logger);
    const standing = useCatalogueStanding();
    const held = into === null ? null : locate(tree.parts, into);
    const adder: Adder = {
        tree,
        descriptions,
        into,
        add: (way, learned) => {
            if (learned !== undefined) {
                learn(learned.reference, learned.name);
            }
            onAdd({ kind: 'add', insertion: way.insertion });
            onBack();
        },
    };
    const searched = state.words.trim() !== '';

    return (
        <section class="hui-card hui-card--flush">
            <div data-pane-head>
                <PaneHead
                    onBack={onBack}
                    backLabel={t('editor.tabs.backToItems')}
                    path={t('editor.tree.title')}
                    title={held === null ? t('editor.add.title') : t('editor.add.under', partName(descriptions, held.part, linked, view))}
                />
            </div>
            <div class="hui-card__body">
                <div class="mega-menu-editor__add">
                    <div class="mega-menu-add-search">
                        <TextInput
                            id={SEARCH}
                            type="search"
                            label={t('editor.add.search.label')}
                            placeholder={t('editor.add.search.label')}
                            value={state.words}
                            disabled={storeId === null}
                            onInput={actions.type}
                        />
                    </div>
                    <div class="mega-menu-add-list">
                        {searched ? (
                            <Found
                                state={state}
                                catalogue={listedCatalogue(standing)}
                                adder={adder}
                                onMore={actions.more}
                            />
                        ) : (
                            <>
                                <OwnRows adder={adder} />
                                <CatalogueGroups standing={standing} adder={adder} />
                            </>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
