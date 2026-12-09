/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The pane "Add to the menu": a search over what this shop has to link to, and under it one form for whatever no
 * search can find — an address of one's own, or a title that leads nowhere.
 *
 * It takes the menu's place in the column rather than standing over the page, so the storefront beside it stays
 * readable while a person looks for what to add, and its head carries the way back to the menu.
 *
 * Everything the pane adds goes into one part of the menu, which its head names, or at the end of the bar when it
 * is adding into no part. What it offers is therefore what may stand there and nothing else: a thing no kind of
 * that place accepts is offered nothing at all rather than a place elsewhere, since a person reads the head and
 * expects what they add where they asked for it.
 *
 * Each result says what it is, its own name in the store view being looked at, what tells it from another of that
 * name, and whether the menu already leads to it. Beside it stands one button for each way the menu's own model
 * accepts it: an item of the bar, a link inside a block, a group of a category's subcategories. A way the model
 * would refuse is not drawn at all, so nothing offered here can be turned down.
 *
 * What no search of a shop can find is under the results: the kinds that stand there and that nothing of the shop
 * leads to, each added by its own name, and the one form for an address of one's own or a title that leads nowhere.
 *
 * Nothing in this file knows what a category or a page is: the ways come from what the kinds say about themselves,
 * and the form below is the field a kind of part leads by, drawn by the same control the part's own form uses.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import {
    Button,
    MessageStrip,
    Notice,
    PaneHead,
    TextInput,
    usePage,
    type Logger,
} from '@hryvinskyi/admin-ui';
import { hasMoreThings, shownThings, type AddingState } from '../application/adding.ts';
import type { Timers } from '../application/autosave.ts';
import type { FoundThing, ThingSearching } from '../application/ports.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import { additionOf, byHandKind, kindsInside, ledInMenu, waysFor } from '../domain/additions.ts';
import { DEFAULT_STORE_VIEW, isComplete, titleOf } from '../domain/field-values.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { StoredObject, StoredValue } from '../domain/stored-values.ts';
import { locate, type Tree } from '../domain/tree.ts';
import { FieldControl } from './PartFormControls.tsx';
import { partName } from './tree-layout.ts';
import { useAdding } from './use-adding.ts';

const SEARCH = 'mega-menu-editor-add-search';
const OWN_KINDS = 'mega-menu-editor-add-kinds';
const BY_HAND = 'mega-menu-editor-add-own';

export interface AddPaneProps {
    readonly tree: Tree;
    /** What every kind of the shop says about itself. */
    readonly descriptions: Descriptions;
    /** The part what is added stands inside; null for the end of the bar. */
    readonly into: string | null;
    /** The store view the shop is searched in; null when there is none to search in. */
    readonly storeId: number | null;
    readonly searching: ThingSearching;
    readonly timers: Timers;
    /** Changes the menu. */
    readonly onAdd: (edit: TreeEdit) => void;
    /** Shows the menu again in place of this pane. */
    readonly onBack: () => void;
    readonly logger: Logger;
}

interface Adding {
    readonly tree: Tree;
    readonly descriptions: Descriptions;
    /** The part what is added stands inside; null for the end of the bar. */
    readonly into: string | null;
    /** Adds a part of a kind holding these fields, and says what was added. */
    readonly add: (kind: string, values: StoredObject, name: string) => void;
}

/** One thing the search found, with every way the menu accepts it. */
function Result({ thing, adding }: { readonly thing: FoundThing; readonly adding: Adding }): JSX.Element {
    const { t } = usePage().translator;
    const { tree, descriptions, into, add } = adding;
    const ways = waysFor(descriptions, tree, into, thing.reference);

    return (
        <li class="mega-menu-editor__add-result">
            <span class="mega-menu-editor__add-words">
                <strong class="mega-menu-editor__add-name">{thing.name}</strong>
                <span class="mega-menu-editor__add-what">{thing.label}</span>
                {thing.path === '' ? null : <span class="mega-menu-editor__add-path">{thing.path}</span>}
                {ledInMenu(descriptions, tree, thing.reference)
                    ? <span class="mega-menu-editor__add-held">{t('editor.add.inMenu')}</span>
                    : null}
            </span>
            <span class="mega-menu-editor__add-ways">
                {ways.map((way) => (
                    <Button
                        key={way.kind}
                        variant="quiet"
                        onClick={() => add(way.kind, way.insertion.values, thing.name)}
                    >
                        {t('editor.add.way', way.label)}
                    </Button>
                ))}
                {ways.length === 0 ? <span class="mega-menu-editor__add-nowhere">{t('editor.add.nowhere')}</span> : null}
            </span>
        </li>
    );
}

/** What the search has to say: a prompt, that it is looking, what it found, that it found nothing, or that it failed. */
function Found({ state, adding }: { readonly state: AddingState; readonly adding: Adding }): JSX.Element {
    const { t } = usePage().translator;
    const things = shownThings(state);
    if (state.standing.kind === 'failed') {
        return <Notice tone="error">{t('editor.add.search.failed')}</Notice>;
    }
    if (state.words.trim() === '') {
        return <p class="mega-menu-editor__nothing">{t('editor.add.search.prompt')}</p>;
    }
    if (things.length === 0) {
        return (
            <p class="mega-menu-editor__nothing" role="status">
                {t(state.standing.kind === 'searching' ? 'editor.add.search.searching' : 'editor.add.search.none')}
            </p>
        );
    }

    return (
        <ul class="mega-menu-editor__add-results">
            {things.map((thing) => (
                <Result key={`${thing.kind}:${thing.name}:${thing.path}`} thing={thing} adding={adding} />
            ))}
        </ul>
    );
}

/**
 * The kinds of part that stand where this pane adds and that nothing of the shop leads to — a block of links, a
 * panel's column, a slot of products. There is nothing to search for and nothing to choose, so each is a button
 * that adds one at once, and whatever that part then wants is said in its own settings.
 */
function OwnKinds({ adding }: { readonly adding: Adding }): JSX.Element | null {
    const { t } = usePage().translator;
    const { tree, descriptions, into, add } = adding;
    const own = kindsInside(descriptions, tree, into).filter((one) => one.leadsNowhere);
    if (own.length === 0) {
        return null;
    }

    return (
        <section class="mega-menu-editor__add-kinds" role="group" aria-labelledby={OWN_KINDS}>
            <h3 class="mega-menu-editor__add-kinds-title" id={OWN_KINDS}>{t('editor.add.kinds.title')}</h3>
            <span class="mega-menu-editor__add-ways">
                {own.map((one) => (
                    <Button
                        key={one.kind.code}
                        variant="quiet"
                        onClick={() => add(one.kind.code, {}, one.kind.label)}
                    >
                        {t('editor.add.kinds.add', one.kind.label)}
                    </Button>
                ))}
            </span>
        </section>
    );
}

/** The form for what no search can find: a title, the reference a part of that kind leads by, and one way to add it. */
function ByHandForm({ adding }: { readonly adding: Adding }): JSX.Element | null {
    const { t } = usePage().translator;
    const { tree, descriptions, into, add } = adding;
    const [values, setValues] = useState<StoredObject>({});
    const hand = byHandKind(descriptions, tree, into);
    if (hand === null) {
        return null;
    }
    const { kind, field } = hand;
    const title = kind.fields.find((one) => one.type === 'titles') ?? null;
    // A title is needed here though the kind does not demand one: nothing of the shop is named, so an empty title
    // would leave a part with nothing to read.
    const named = title === null || titleOf(values[title.name], DEFAULT_STORE_VIEW) !== '';
    const whole = named && isComplete(descriptions, field, values[field.name]);
    const set = (name: string, value: StoredValue): void => setValues((held) => ({ ...held, [name]: value }));

    return (
        <section class="mega-menu-editor__add-own" role="group" aria-labelledby={BY_HAND}>
            <h3 class="mega-menu-editor__add-own-title" id={BY_HAND}>{t('editor.add.own.title')}</h3>
            <p class="mega-menu-editor__add-own-text">{t('editor.add.own.text')}</p>
            {title === null ? null : (
                <FieldControl
                    id={`${BY_HAND}-${title.name}`}
                    field={title}
                    value={values[title.name]}
                    descriptions={descriptions}
                    readOnly={false}
                    needed
                    onChange={(value) => set(title.name, value)}
                />
            )}
            <FieldControl
                id={`${BY_HAND}-${field.name}`}
                field={field}
                value={values[field.name]}
                descriptions={descriptions}
                readOnly={false}
                onChange={(value) => set(field.name, value)}
            />
            <Button
                variant="primary"
                disabled={!whole}
                onClick={() => {
                    add(kind.code, values, title === null ? kind.label : titleOf(values[title.name], DEFAULT_STORE_VIEW));
                    setValues({});
                }}
            >
                {t('editor.add.own.add')}
            </Button>
        </section>
    );
}

export function AddPane(props: AddPaneProps): JSX.Element {
    const { tree, descriptions, into, storeId, searching, timers, onAdd, logger } = props;
    const { t } = usePage().translator;
    const { state, actions } = useAdding({ searching, timers, storeId }, logger);
    const held = into === null ? null : locate(tree.parts, into);
    const adding: Adding = {
        tree,
        descriptions,
        into,
        add: (kind: string, values: StoredObject, name: string): void => {
            const insertion = additionOf(descriptions, tree, into, kind, values);
            if (insertion === null) {
                return;
            }
            onAdd({ kind: 'add', insertion });
            actions.added(name);
        },
    };

    return (
        <section class="hui-card">
            <div data-pane-head>
                <PaneHead
                    onBack={props.onBack}
                    backLabel={t('editor.pane.back')}
                    path={t('editor.tree.title')}
                    title={held === null ? t('editor.add.title') : t('editor.add.under', partName(descriptions, held.part))}
                />
            </div>
            <div class="hui-card__body">
                <div class="mega-menu-editor__add">
                    {state.added === null ? null : (
                        <MessageStrip tone="success">{t('editor.add.added', state.added)}</MessageStrip>
                    )}
                    <p class="mega-menu-editor__add-text">{t('editor.add.text')}</p>
                    <TextInput
                        id={SEARCH}
                        type="search"
                        label={t('editor.add.search.label')}
                        placeholder={t('editor.add.search.placeholder')}
                        value={state.words}
                        disabled={storeId === null}
                        onInput={actions.type}
                    />
                    <Found state={state} adding={adding} />
                    {hasMoreThings(state) ? (
                        <Button variant="quiet" onClick={actions.more}>{t('editor.add.search.more')}</Button>
                    ) : null}
                    <OwnKinds adding={adding} />
                    <ByHandForm adding={adding} />
                </div>
            </div>
        </section>
    );
}
