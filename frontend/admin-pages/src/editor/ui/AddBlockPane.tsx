/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The pane "Add a block": each kind of block a column takes, with what it is for, and one press that adds it and takes
 * the person back to the tree.
 *
 * What is listed is whatever the descriptions say stands in the column, so a kind another module brings is offered
 * with no line of this screen changing. What a kind is for is worded for the kinds the shop ships; a kind with no
 * words is listed by its name alone. A kind that cannot start without a picture is added once the gallery has given
 * one, and is shown as a row nobody can press where the gallery cannot be opened.
 */
import type { JSX } from 'preact';
import { MessageStrip, PaneHead, usePage } from '@hryvinskyi/admin-ui';
import type { TreeEdit } from '../application/tree-edits.ts';
import { glyphOf, type Descriptions } from '../domain/kind-descriptions.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';
import { AddGroup, AddRow } from './AddRows.tsx';
import { useLinked } from './linked-naming.ts';
import { trailTo } from './PartPaneHead.tsx';
import { useTitleView } from './title-view.ts';
import { useBlockAdding } from './use-block-adding.ts';

/** How the trail to the column reads between one part and the next. */
const ALONG = ' › ';

/** The id the heading over the blocks has, which names the group. */
const GROUP = 'mega-menu-editor-add-blocks';

/** What each kind of block the shop ships is for, in the order they are listed; a kind with no words follows them. */
const ABOUT: ReadonlyMap<string, string> = new Map([
    ['cats', 'editor.addBlock.about.cats'],
    ['links', 'editor.addBlock.about.links'],
    ['filter', 'editor.addBlock.about.filter'],
    ['products', 'editor.addBlock.about.products'],
    ['banner', 'editor.addBlock.about.banner'],
    ['cms', 'editor.addBlock.about.cms'],
]);

export interface AddBlockPaneProps {
    readonly tree: Tree;
    readonly descriptions: Descriptions;
    /** The column the block is added to. */
    readonly into: string;
    /** Changes the menu. */
    readonly onAdd: (edit: TreeEdit) => void;
    /** Shows the menu again in place of this pane. */
    readonly onBack: () => void;
}

function BlockRows(props: AddBlockPaneProps & { readonly holder: Part; readonly position: number }): JSX.Element {
    const { tree, descriptions, holder, onAdd, onBack } = props;
    const { translator } = usePage();
    const { t } = translator;
    const linked = useLinked();
    const adding = useBlockAdding(descriptions, tree.parts, holder, onAdd, onBack);
    const told = [...ABOUT.keys()];
    const placeOf = (code: string): number => {
        const at = told.indexOf(code);

        return at === -1 ? told.length : at;
    };
    const ordered = [...adding.offered].sort((a, b) => placeOf(a.kind.code) - placeOf(b.kind.code));
    const trail = trailTo(descriptions, tree.parts, holder.id, linked, useTitleView().code);
    const path = [...trail, t('editor.form.columnNumber', props.position)];

    return (
        <section class="hui-card hui-card--flush">
            <div data-pane-head>
                <PaneHead onBack={onBack} backLabel={t('editor.tabs.backToItems')} path={path.join(ALONG)} title={t('editor.addBlock.title')} />
            </div>
            <div class="hui-card__body">
                <div class="mega-menu-editor__add">
                    <AddGroup id={GROUP} title={t('editor.addBlock.group')}>
                        {ordered.map(({ kind, startable }) => {
                            const about = ABOUT.get(kind.code);

                            return (
                                <AddRow
                                    key={kind.code}
                                    glyph={glyphOf(kind)}
                                    label={kind.label}
                                    about={about === undefined ? [] : [t(about)]}
                                    disabled={!startable || adding.busy}
                                    onPress={() => adding.add(kind.code)}
                                />
                            );
                        })}
                    </AddGroup>
                    {adding.failed ? <MessageStrip tone="error">{t('editor.partDesign.pictureFailed')}</MessageStrip> : null}
                    {adding.unreadable ? <MessageStrip tone="error">{t('editor.form.picture.unreadable')}</MessageStrip> : null}
                </div>
            </div>
        </section>
    );
}

export function AddBlockPane(props: AddBlockPaneProps): JSX.Element | null {
    const held = locate(props.tree.parts, props.into);

    return held === null ? null : <BlockRows {...props} holder={held.part} position={held.index + 1} />;
}
