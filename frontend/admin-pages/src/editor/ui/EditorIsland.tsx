/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor of one menu: the module's frame, what the screen says about the saving, and the three regions it is
 * made of — the menu's tree, the selected part's form, and the preview of the saved draft.
 *
 * The screen opens on neither a tree nor an empty one: the page's document says which menu is open, the draft is
 * read through its own endpoint, and until it answers the screen says it is reading. A draft that could not be read
 * is its own state, with the storefront left alone and the reading offered again.
 *
 * An admin who may see the menu but not change it is told so and shown the menu whole: nothing that changes it is
 * offered, and the regions are handed nothing to change it with. The endpoints ask the same permission again; this
 * is the screen alone.
 */
import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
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
import { draftOf, selectedPart } from '../application/editor-state.ts';
import type { DraftLoading, DraftSaving, PreviewFrames } from '../application/ports.ts';
import { partKind, submenuShape, type Descriptions } from '../domain/kind-descriptions.ts';
import { EditorStrips } from './EditorStrips.tsx';
import { FormRegion } from './FormRegion.tsx';
import { PreviewRegion } from './PreviewRegion.tsx';
import { TreeRegion } from './TreeRegion.tsx';
import { useEditor, type EditorPorts } from './use-editor.ts';

export interface EditorIslandProps {
    readonly document: EditorDocument;
    readonly loading: DraftLoading;
    readonly saving: DraftSaving;
    /** Reads what a preview frame shows once it has loaded. */
    readonly frames: PreviewFrames;
    readonly timers: Timers;
    readonly clock: Clock;
    readonly logger: Logger;
}

interface EditorScreenProps {
    readonly shell: ModuleShell;
    readonly facts: EditorFacts;
    readonly ports: EditorPorts;
    readonly stores: readonly StoreView[];
    readonly frames: PreviewFrames;
    readonly logger: Logger;
}

/** What a kind of part, or a shape of submenu, is called; its own code when the shop describes neither. */
const labelled = (descriptions: Descriptions) => (code: string): string =>
    partKind(descriptions, code)?.label ?? submenuShape(descriptions, code)?.label ?? code;

function EditorScreen({ shell, facts, ports, stores, frames, logger }: EditorScreenProps): JSX.Element {
    const { state, actions } = useEditor(facts, ports, logger);
    const { translator } = usePage();
    const { t } = translator;
    const draft = draftOf(state);
    const edit = actions.edit;

    return (
        <PageShell shell={shell} icon="menu_open">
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
                        {facts.mayChange ? (
                            <EditorStrips
                                standing={draft.standing}
                                refusal={draft.refusal}
                                labelOf={labelled(facts.descriptions)}
                                onReload={actions.reload}
                                onDismissRefusal={actions.dismissRefusal}
                            />
                        ) : null}
                        <div class="mega-menu-editor">
                            <TreeRegion
                                tree={draft.tree}
                                descriptions={facts.descriptions}
                                selected={draft.selected}
                                onSelect={actions.select}
                                onEdit={edit}
                            />
                            <FormRegion
                                part={selectedPart(draft)}
                                descriptions={facts.descriptions}
                                parts={draft.tree.parts}
                                onField={edit === null ? null : (change) => edit({ kind: 'setField', change })}
                            />
                            <PreviewRegion
                                previews={facts.previews}
                                stores={stores}
                                draft={draft}
                                frames={frames}
                                timers={ports.timers}
                            />
                        </div>
                    </>
                )}
            </PageMain>
        </PageShell>
    );
}

export function EditorIsland({ document, loading, saving, frames, timers, clock, logger }: EditorIslandProps): JSX.Element {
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
                frames={frames}
                logger={logger}
            />
        </PageProvider>
    );
}
