/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor of one menu: the module's frame, what the screen says about the saving, and the two columns it is made
 * of — the menu's own column, which holds one of its three panes at a time, and the preview of the saved draft
 * beside it.
 *
 * Which pane the menu's column holds is `LeftColumn`'s to read; this file hands it the three and says what each way
 * back does. Choosing a part is the screen's selection and nothing more, so a part chosen in the tree, in the form
 * or by a click in the preview all open the same pane.
 *
 * Which store view the screen is looking at is the screen's own and not a pane's: the preview is drawn for it and
 * the adding searches the shop in it, so a person reading one shop's catalogue adds that shop's categories.
 *
 * The screen opens on neither a tree nor an empty one: the page's document says which menu is open, the draft is
 * read through its own endpoint, and until it answers the screen says it is reading. A draft that could not be read
 * is its own state, with the storefront left alone and the reading offered again.
 *
 * An admin who may see the menu but not change it is told so and shown the menu whole: nothing that changes it is
 * offered, and the panes are handed nothing to change it with. Publishing is a rule of its own, so the header offers
 * it to whoever may publish and to nobody else, whether or not they may change the menu. The endpoints ask the same
 * permissions again; this is the screen alone.
 */
import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import {
    CardState,
    createPageTranslator,
    Notice,
    PageMain,
    PageProvider,
    PageShell,
    useKit,
    usePage,
    type Logger,
    type ModuleShell,
    type StoreView,
} from '@hryvinskyi/admin-ui';
import type { EditorDocument, EditorFacts } from '../adapters/editor-document.ts';
import type { Clock, Timers } from '../application/autosave.ts';
import { draftOf, selectedPart, unsaved } from '../application/editor-state.ts';
import type {
    DraftLoading,
    DraftSaving,
    GroupConverting,
    GroupViewing,
    MenuPublishing,
    PreviewFrames,
    PreviewMessages,
    ThingSearching,
} from '../application/ports.ts';
import { chosenPreview } from '../application/preview.ts';
import { partKind, submenuShape, type Descriptions } from '../domain/kind-descriptions.ts';
import { AddPane } from './AddPane.tsx';
import { BlockRegion } from './BlockRegion.tsx';
import { HeaderActions, PUBLISH_ID } from './HeaderActions.tsx';
import { EditorStrips } from './EditorStrips.tsx';
import { FormRegion } from './FormRegion.tsx';
import { LeftColumn, type Adding } from './LeftColumn.tsx';
import { PreviewRegion } from './PreviewRegion.tsx';
import { PublishDrawer } from './PublishDrawer.tsx';
import { TreeRegion } from './TreeRegion.tsx';
import { useEditor, type EditorPorts } from './use-editor.ts';
import { usePublishing } from './use-publishing.ts';
import type { GroupPorts } from './use-category-group.ts';

export interface EditorIslandProps {
    readonly document: EditorDocument;
    readonly loading: DraftLoading;
    readonly saving: DraftSaving;
    /** Makes the stored draft live, for an admin whose role may publish. */
    readonly publishing: MenuPublishing;
    /** Looks for what the shop has to link to, for the drawer that adds to the menu. */
    readonly searching: ThingSearching;
    /** Reads what a category group of the menu holds; nothing when the page carries no such address. */
    readonly viewingGroups?: GroupViewing | null | undefined;
    /** Works out the links a category group becomes; nothing when the page carries no such address. */
    readonly convertingGroups?: GroupConverting | null | undefined;
    /** Reads what a preview frame shows once it has loaded. */
    readonly frames: PreviewFrames;
    /** The messages posted to the page, which is how the render in the preview speaks to the screen. */
    readonly messages?: PreviewMessages | null | undefined;
    readonly timers: Timers;
    readonly clock: Clock;
    readonly logger: Logger;
}

interface EditorScreenProps {
    readonly shell: ModuleShell;
    readonly facts: EditorFacts;
    readonly ports: EditorPorts;
    readonly stores: readonly StoreView[];
    readonly publishing: MenuPublishing;
    readonly searching: ThingSearching;
    readonly viewingGroups: GroupViewing | null;
    readonly convertingGroups: GroupConverting | null;
    readonly frames: PreviewFrames;
    readonly messages: PreviewMessages | null;
    readonly logger: Logger;
}

/** What a kind of part, or a shape of submenu, is called; its own code when the shop describes neither. */
const labelled = (descriptions: Descriptions) => (code: string): string =>
    partKind(descriptions, code)?.label ?? submenuShape(descriptions, code)?.label ?? code;

function EditorScreen(props: EditorScreenProps): JSX.Element {
    const { shell, facts, ports, stores, searching, frames, messages, logger } = props;
    const { state, actions } = useEditor(facts, ports, logger);
    const publishing = usePublishing(
        { publishing: facts.mayPublish ? props.publishing : null, clock: ports.clock },
        logger
    );
    const { translator } = usePage();
    const { t } = translator;
    const draft = draftOf(state);
    const chosen = draft === null ? null : selectedPart(draft);
    const edit = actions.edit;
    const listening = useMemo(
        () => (messages === null ? null : { messages, said: actions.heard }),
        [messages, actions]
    );
    // The store view the screen is looking at: the preview is drawn for it and the adding searches in it, so the
    // catalogue's names and addresses are one shop's wherever they are read.
    const [picked, pickStore] = useState<number | null>(null);
    const [adding, setAdding] = useState<Adding | null>(null);
    const lookingAt = chosenPreview(facts.previews, picked)?.storeId ?? facts.menu.storeIds[0] ?? null;
    // What the screen of a category group reaches: its two endpoints, the store view the screen is looking at and
    // the draft the server last accepted, since a group is read of the saved draft.
    const viewing = props.viewingGroups ?? null;
    const converting = props.convertingGroups ?? null;
    const group = useMemo((): GroupPorts | null => (viewing === null ? null : {
        viewing,
        converting: edit === null ? null : converting,
        storeId: lookingAt,
        storeName: stores.find((store) => store.id === lookingAt)?.name ?? '',
        saved: draft?.saved ?? 0,
        logger,
    }), [viewing, converting, edit, lookingAt, stores, draft?.saved, logger]);

    return (
        <PageShell
            shell={shell}
            icon="menu_open"
            actions={draft === null || (actions.saveNow === null && publishing.ask === null) ? undefined : (
                <HeaderActions
                    unsaved={unsaved(draft)}
                    saving={draft.standing.kind === 'sending'}
                    onSave={actions.saveNow}
                    onPublish={publishing.ask}
                    publishing={publishing.standing.kind === 'sending'}
                />
            )}
        >
            <PageMain>
                {facts.mayChange ? null : (
                    <Notice tone="info" muted>{t('editor.readOnly')}</Notice>
                )}
                {state.status === 'loading' ? (
                    <p class="mega-menu-editor__loading" role="status">{t('editor.loading')}</p>
                ) : null}
                {state.status === 'failed' ? (
                    <CardState
                        kind="failed"
                        title={t('editor.failed.title')}
                        text={t('editor.failed.text')}
                        action={{ onClick: actions.reload }}
                    />
                ) : null}
                {draft === null ? null : (
                    <>
                        <EditorStrips
                            standing={draft.standing}
                            publishing={publishing.standing}
                            refusal={draft.refusal}
                            labelOf={labelled(facts.descriptions)}
                            onReload={actions.reload}
                            onDismissRefusal={actions.dismissRefusal}
                        />
                        <div class="mega-menu-editor">
                            <LeftColumn
                                part={chosen}
                                adding={edit === null ? null : adding}
                                tree={(
                                    <TreeRegion
                                        tree={draft.tree}
                                        descriptions={facts.descriptions}
                                        selected={draft.selected}
                                        previewed={draft.previewed}
                                        onSelect={actions.select}
                                        onAdd={edit === null ? null : (into): void => setAdding({ into })}
                                        onEdit={edit}
                                    />
                                )}
                                settings={chosen === null ? null : (
                                    <FormRegion
                                        part={chosen}
                                        descriptions={facts.descriptions}
                                        parts={draft.tree.parts}
                                        onBack={(): void => actions.select(null)}
                                        onField={edit === null ? null : (change) => edit({ kind: 'setField', change })}
                                    >
                                        <BlockRegion
                                            part={chosen}
                                            descriptions={facts.descriptions}
                                            parts={draft.tree.parts}
                                            onSelect={actions.select}
                                            onEdit={edit}
                                            group={group}
                                        />
                                    </FormRegion>
                                )}
                                additions={edit === null ? null : (
                                    <AddPane
                                        tree={draft.tree}
                                        descriptions={facts.descriptions}
                                        into={adding?.into ?? null}
                                        storeId={lookingAt}
                                        searching={searching}
                                        timers={ports.timers}
                                        onAdd={edit}
                                        onBack={(): void => setAdding(null)}
                                        logger={logger}
                                    />
                                )}
                            />
                            <PreviewRegion
                                previews={facts.previews}
                                stores={stores}
                                draft={draft}
                                frames={frames}
                                timers={ports.timers}
                                listening={listening}
                                picked={picked}
                                onPick={pickStore}
                            />
                        </div>
                    </>
                )}
            </PageMain>
            {publishing.asking ? (
                <PublishDrawer
                    headers={facts.headers}
                    stores={stores}
                    returnFocusId={PUBLISH_ID}
                    onPublish={publishing.publish}
                    onClose={publishing.leave}
                />
            ) : null}
        </PageShell>
    );
}

export function EditorIsland(props: EditorIslandProps): JSX.Element {
    const { document, loading, saving, publishing, searching, frames, messages, timers, clock, logger } = props;
    const { locale } = useKit();
    const page = useMemo(() => ({
        translator: createPageTranslator(locale, document.phrases, logger),
        link: document.link,
    }), [locale, document, logger]);
    const ports = useMemo((): EditorPorts => ({ loading, saving, timers, clock }), [loading, saving, timers, clock]);

    return (
        <PageProvider page={page}>
            <EditorScreen
                shell={document.shell}
                facts={document.data}
                ports={ports}
                stores={document.stores}
                publishing={publishing}
                searching={searching}
                viewingGroups={props.viewingGroups ?? null}
                convertingGroups={props.convertingGroups ?? null}
                frames={frames}
                messages={messages ?? null}
                logger={logger}
            />
        </PageProvider>
    );
}
