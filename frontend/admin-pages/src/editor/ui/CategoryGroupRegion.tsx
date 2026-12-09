/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The screen of one category group: every subcategory the group considers, in the catalogue's order, under the title
 * it will print — those it leaves out among them, each with the rule that leaves it out — and the two things a
 * person does to it here: leave one subcategory out of the menu, or turn the whole group into links of its own.
 *
 * What a group prints is the catalogue's answer in one store view, so the list is the server's and is read for the
 * store view the screen is looking at, which the screen names. Turning the group into links cannot be undone by
 * itself, so it is asked about first, and the question says what is lost and which store view's list it is about.
 * Where a block of links cannot stand the action is not offered at all, with the reason shown.
 *
 * The group's own fields — its category, its order, the titles it gives single categories — are the form's; this is
 * what only the shop can answer.
 */
import type { JSX } from 'preact';
import { useCallback } from 'preact/hooks';
import { Badge, Button, Notice, usePage, worded, type Translator } from '@hryvinskyi/admin-ui';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { GroupEntry } from '../application/ports.ts';
import {
    becomesLinks,
    CATEGORY_GROUP_KIND,
    hiddenInGroup,
    LEFT_OUT_BY_HAND,
    type NewPart,
} from '../domain/category-group.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { Part } from '../domain/tree.ts';
import { leftOutSentence } from './group-sentences.ts';
import { useCategoryGroup, type GroupPorts, type Sight } from './use-category-group.ts';

export interface CategoryGroupRegionProps {
    /** The chosen part; the screen is drawn for a category group and for nothing else. */
    readonly part: Part;
    readonly descriptions: Descriptions;
    /** The bar the part stands in, which says whether a block of links may stand where it stands. */
    readonly parts: readonly Part[];
    /** What this screen reaches; nothing when the page carries no group endpoints. */
    readonly group?: GroupPorts | null | undefined;
    /** Changes the menu; null when the admin may not change it. */
    readonly onEdit: ((edit: TreeEdit) => void) | null;
}

interface GroupScreenProps extends CategoryGroupRegionProps {
    readonly group: GroupPorts;
}

/** How many of the subcategories read are printed, and how many are left out. */
const counted = (entries: readonly GroupEntry[]): { readonly printed: number; readonly leftOut: number } => ({
    printed: entries.filter((entry) => entry.leftOut === '').length,
    leftOut: entries.filter((entry) => entry.leftOut !== '').length,
});

/** The subcategories read, or none while they are being read or could not be. */
const entriesOf = (sight: Sight): readonly GroupEntry[] => (sight.kind === 'read' ? sight.entries : []);

interface RowProps {
    readonly entry: GroupEntry;
    readonly translator: Translator;
    /** Leaves this subcategory out of the menu, or puts it back; null when the admin may not change the menu. */
    readonly onLeaveOut: ((hidden: boolean) => void) | null;
}

function Row({ entry, translator, onLeaveOut }: RowProps): JSX.Element {
    const { t } = translator;
    const byHand = entry.leftOut === LEFT_OUT_BY_HAND;
    const offered = onLeaveOut !== null && (entry.leftOut === '' || byHand);

    return (
        <li class="mega-menu-list__item" data-left-out={entry.leftOut === '' ? undefined : 'true'}>
            <div class="mega-menu-list__row">
                <div class="mega-menu-list__main">
                    <span class="mega-menu-list__line">
                        <span class="mega-menu-list__title">{entry.title}</span>
                        {entry.badge === '' ? null : <Badge>{entry.badge}</Badge>}
                    </span>
                    {entry.ownTitle === '' ? null : (
                        <span class="mega-menu-list__meta">{t('editor.group.ownTitle')}</span>
                    )}
                    {entry.leftOut === '' ? null : (
                        <span class="mega-menu-list__meta">{worded(translator, leftOutSentence(entry.leftOut))}</span>
                    )}
                </div>
                {offered ? (
                    <div class="mega-menu-list__aside">
                        <Button variant="quiet" onClick={() => onLeaveOut(!byHand)}>
                            {t(byHand ? 'editor.group.show' : 'editor.group.hide')}
                        </Button>
                    </div>
                ) : null}
            </div>
        </li>
    );
}

interface ConversionProps {
    /** Whether a block of links may stand where the group stands. */
    readonly offered: boolean;
    readonly asking: boolean;
    readonly turning: boolean;
    readonly printed: number;
    readonly storeName: string;
    readonly onAsk: () => void;
    readonly onKeep: () => void;
    readonly onTurn: () => void;
}

function Conversion(props: ConversionProps): JSX.Element {
    const { translator } = usePage();
    const { t } = translator;
    if (!props.offered) {
        return <p class="mega-menu-editor__nothing">{t('editor.group.convert.onlyInColumn')}</p>;
    }
    if (!props.asking) {
        return (
            <p class="mega-menu-group__actions">
                <Button variant="secondary" icon="link" onClick={props.onAsk}>
                    {t('editor.group.convert.open')}
                </Button>
            </p>
        );
    }

    return (
        <Notice tone="warning">
            <span class="mega-menu-group__question">
                <span>{t('editor.group.convert.question', props.printed, props.storeName)}</span>
                <span class="hui-actions">
                    <Button variant="tertiary" busy={props.turning} onClick={props.onTurn}>
                        {t('editor.group.convert.confirm')}
                    </Button>
                    <Button variant="link" onClick={props.onKeep}>{t('editor.group.convert.keep')}</Button>
                </span>
            </span>
        </Notice>
    );
}

function GroupScreen({ part, descriptions, parts, group, onEdit }: GroupScreenProps): JSX.Element {
    const { translator } = usePage();
    const { t } = translator;
    const turned = useCallback(
        (links: NewPart): void => onEdit?.({ kind: 'replace', partId: part.id, part: links }),
        [onEdit, part.id]
    );
    const { sight, asking, turning, unturned, actions } = useCategoryGroup(part.id, group, turned);
    const entries = entriesOf(sight);
    const titleId = `mega-menu-group-${part.id}-title`;
    const { printed, leftOut } = counted(entries);
    const leaveOut = onEdit === null
        ? null
        : (categoryId: number, hidden: boolean): void => onEdit({
            kind: 'setField',
            change: { partId: part.id, field: 'ov', value: hiddenInGroup(part, categoryId, hidden) },
        });

    return (
        <div class="mega-menu-group">
            <h3 class="mega-menu-editor__region-title" id={titleId}>{t('editor.group.title')}</h3>
            <p class="mega-menu-group__store">{t('editor.group.inStore', group.storeName)}</p>
            {sight.kind === 'reading' ? (
                <p class="mega-menu-editor__nothing" role="status">{t('editor.group.reading')}</p>
            ) : null}
            {sight.kind === 'failed' ? (
                <p class="mega-menu-editor__nothing">{t('editor.group.failed')}</p>
            ) : null}
            {sight.kind === 'read' && entries.length === 0 ? (
                <p class="mega-menu-editor__nothing">{t('editor.group.empty')}</p>
            ) : null}
            {entries.length === 0 ? null : (
                <ul class="mega-menu-list" aria-labelledby={titleId}>
                    {entries.map((entry) => (
                        <Row
                            key={entry.categoryId}
                            entry={entry}
                            translator={translator}
                            onLeaveOut={leaveOut === null
                                ? null
                                : (hidden: boolean): void => leaveOut(entry.categoryId, hidden)}
                        />
                    ))}
                </ul>
            )}
            {leftOut === 0 ? null : (
                <p class="mega-menu-group__summary">{t('editor.group.leftOutSummary', leftOut)}</p>
            )}
            {onEdit === null ? null : (
                <Conversion
                    offered={becomesLinks(descriptions, parts, part.id)}
                    asking={asking}
                    turning={turning}
                    printed={printed}
                    storeName={group.storeName}
                    onAsk={actions.ask}
                    onKeep={actions.keep}
                    onTurn={actions.turn}
                />
            )}
            {unturned ? (
                <p class="mega-menu-editor__nothing">{t('editor.group.convert.failed')}</p>
            ) : null}
        </div>
    );
}

export function CategoryGroupRegion(props: CategoryGroupRegionProps): JSX.Element | null {
    const group = props.group ?? null;
    if (group === null || props.part.kind !== CATEGORY_GROUP_KIND) {
        return null;
    }

    return <GroupScreen key={props.part.id} {...props} group={group} />;
}
