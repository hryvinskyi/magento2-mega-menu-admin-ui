/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the tree's mouse and keyboard to the model: a part dragged or picked up, the place it is over, the change
 * handed over when it is put down, the parts a person has collapsed, and what each row's menu offers.
 *
 * The mouse and the keys do the same thing. Either one ends by asking the menu to move the part to a place, and the
 * menu answers through the one way the screen changes it; nothing here reorders anything. A person with the mouse
 * may drop a part on a place the kinds refuse, and the menu then says why. A person with the keys is only ever taken
 * to places the kinds accept, and is told in words where the part is and what became of it, since nothing else
 * says so to them.
 *
 * Reading a tree is one thing and changing it another: an admin who may only look is handed no way to change the
 * menu, so no part can be picked up for them, the key that would pick one up chooses it, and no row offers anything.
 *
 * Which parts are collapsed is the screen's and the screen's alone. It is never written into the draft: a person who
 * closed a branch to see past it has changed nothing about the menu, and the next person to open the editor finds
 * the tree as the shop's visitors meet it.
 *
 * It also holds where each row is, which is how focus is put back on a part that was carried and how the chosen
 * part is brought into view wherever it was chosen from.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { tabAfterKey, type MenuAction, type Translator } from '@hryvinskyi/admin-ui';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { locate, type Tree } from '../domain/tree.ts';
import { useLinked } from './linked-naming.ts';
import { rowOffers, type OfferDoers } from './row-offers.ts';
import { carriedBy, IDLE, type Gesture } from './tree-gesture.ts';
import {
    allowedSlots,
    collapsedOnEntry,
    layoutTree,
    partName,
    rowStandingFor,
    slotKey,
    type DropSlot,
    type GroupLines,
    type TreeEntry,
} from './tree-layout.ts';
import { PLACE_PHRASES } from './refusal-sentences.ts';

/** What the tree's parts do when a person reaches them. */
export interface TreeActions {
    /** Chooses the part. */
    select(partId: string): void;
    /** The row of a part is the one that takes the keys now. */
    focused(partId: string): void;
    key(event: KeyboardEvent, partId: string): void;
    /** Collapses the parts inside the part, or draws them again. */
    toggle(partId: string): void;
    /** What the part's own menu offers; nothing at all for an admin who may not change the menu. */
    offers(partId: string): readonly MenuAction[];
    /** Focus left the tree: a part picked up with the keys is let go. */
    focusLeft(event: FocusEvent): void;
    dragStart(event: DragEvent, partId: string): void;
    dragEnd(): void;
    dragOver(event: DragEvent, slot: DropSlot): void;
    dragLeave(slot: DropSlot): void;
    drop(event: DragEvent, slot: DropSlot): void;
}

/** Kept by the column while another pane occupies the tree's place. */
export interface TreeMemory {
    opened: string | null;
    collapsed: ReadonlySet<string> | null;
}

export interface TreeGestureDeps {
    readonly memory?: TreeMemory | undefined;
    readonly tree: Tree;
    readonly descriptions: Descriptions;
    readonly selected: string | null;
    readonly words: Translator;
    /** What a group of subcategories is followed by; null while the catalogue is not known. */
    readonly groupLines: GroupLines | null;
    readonly onSelect: (partId: string | null) => void;
    /** Changes the menu; null when the admin may not change it. */
    readonly onEdit: ((edit: TreeEdit) => void) | null;
    /** Opens what may be added inside one part of the menu; null when the admin may not change it. */
    readonly onAddInto: ((partId: string) => void) | null;
}

export interface TreeGesture {
    readonly gesture: Gesture;
    /** Every row, and the places a picked-up part could go down in. */
    readonly entries: readonly TreeEntry[];
    /** The row the Tab key reaches: one for the whole tree. */
    readonly tabStop: string | null;
    /** What was said about the last thing done with a part, for those who cannot see it. */
    readonly said: string;
    readonly actions: TreeActions;
    /** Remembers the element of a row, so focus can be put back on it. */
    register(partId: string, element: HTMLElement | null): void;
}

/** How long a drag waits before the places are drawn, so that the browser has taken hold of the part first. */
const DRAWN_AFTER_MS = 0;

export function useTreeGesture(deps: TreeGestureDeps): TreeGesture {
    const { tree, descriptions, selected, groupLines, words, onSelect, onEdit, onAddInto } = deps;
    const linked = useLinked();
    const [gesture, setGesture] = useState<Gesture>(IDLE);
    const [focused, setFocused] = useState<string | null>(null);
    const [said, setSaid] = useState('');
    const { memory } = deps;
    const [collapsed, setCollapsed] = useState(() =>
        collapsedOnEntry(tree, descriptions, selected ?? memory?.opened ?? null, memory?.collapsed)
    );
    useLayoutEffect(() => {
        if (memory) {
            memory.collapsed = collapsed;
        }
    }, [memory, collapsed]);
    const elements = useRef(new Map<string, HTMLElement>());
    const refocus = useRef<string | null>(null);
    const drawing = useRef<ReturnType<typeof setTimeout> | null>(null);

    const entries = useMemo(
        () => layoutTree(tree, descriptions, carriedBy(gesture), collapsed, groupLines),
        [tree, descriptions, gesture, collapsed, groupLines]
    );
    const rowIds = useMemo(
        () => entries.flatMap((entry) => (entry.type === 'row' ? [entry.part.id] : [])),
        [entries]
    );
    // The pane that was open may have shown a part the tree draws no row for, as a link of a block is.
    useLayoutEffect(() => {
        if (memory && memory.opened !== null) {
            memory.opened = rowStandingFor(tree.parts, rowIds, memory.opened);
        }
    }, [memory, tree, rowIds]);
    const candidates: readonly (string | null | undefined)[] = [focused, selected, rowIds[0]];
    const tabStop = candidates.find((id): id is string => id !== null && id !== undefined && rowIds.includes(id)) ?? null;

    useEffect(() => {
        const element = refocus.current === null ? undefined : elements.current.get(refocus.current);
        refocus.current = null;
        element?.focus();
    });
    // A part is chosen in the tree, in the form, or by a click in the preview, where its row may be out of sight.
    useEffect(() => {
        if (selected !== null) {
            elements.current.get(selected)?.scrollIntoView({ block: 'nearest' });
        }
    }, [selected]);
    useEffect(() => (): void => {
        if (drawing.current !== null) {
            clearTimeout(drawing.current);
        }
    }, []);

    const nameOf = (partId: string): string => {
        const located = locate(tree.parts, partId);

        return located === null ? partId : partName(descriptions, located.part, linked);
    };
    const whereIs = (parentId: string | null): string =>
        (parentId === null ? words.t(PLACE_PHRASES.top) : nameOf(parentId));
    const placeOf = (slot: DropSlot, list: readonly TreeEntry[]): readonly [number, number, string] => [
        slot.index + 1,
        list.filter((entry) => entry.type === 'slot' && entry.parentId === slot.parentId).length,
        whereIs(slot.parentId),
    ];

    const stopDrawing = (): void => {
        if (drawing.current !== null) {
            clearTimeout(drawing.current);
            drawing.current = null;
        }
    };

    const putDown = (partId: string, slot: DropSlot): void => {
        if (onEdit !== null && !slot.unchanged) {
            onEdit({ kind: 'move', move: { partId, parentId: slot.parentId, index: slot.index } });
        }
    };

    const lift = (partId: string): boolean => {
        const places = layoutTree(tree, descriptions, partId, collapsed);
        const own = places.find((entry): entry is DropSlot => entry.type === 'slot' && entry.unchanged);
        if (own === undefined) {
            return false;
        }
        setGesture({ mode: 'carrying', partId, at: slotKey(own.parentId, own.index) });
        const [position, of, where] = placeOf(own, places);
        setSaid(words.t('editor.tree.carry.picked', nameOf(partId), position, of, where));

        return true;
    };

    const drop = (partId: string, at: string): void => {
        const slot = allowedSlots(entries).find((candidate) => slotKey(candidate.parentId, candidate.index) === at);
        setGesture(IDLE);
        refocus.current = partId;
        if (slot === undefined || slot.unchanged) {
            setSaid(words.t('editor.tree.carry.kept', nameOf(partId)));

            return;
        }
        const [position, of, where] = placeOf(slot, entries);
        putDown(partId, slot);
        setSaid(words.t('editor.tree.carry.dropped', nameOf(partId), position, of, where));
    };

    const onKey = {
        idle: (event: KeyboardEvent, partId: string): boolean => {
            if (event.key === 'Enter') {
                onSelect(partId);

                return true;
            }
            if (event.key === ' ') {
                if (onEdit === null) {
                    onSelect(partId);

                    return true;
                }

                return lift(partId);
            }
            const next = tabAfterKey(rowIds, partId, event.key);
            if (next === null) {
                return false;
            }
            elements.current.get(next)?.focus();

            return true;
        },
        dragging: (): boolean => false,
        carrying: (event: KeyboardEvent, partId: string): boolean => {
            if (gesture.mode !== 'carrying') {
                return false;
            }
            if (event.key === 'Escape') {
                setGesture(IDLE);
                setSaid(words.t('editor.tree.carry.kept', nameOf(partId)));

                return true;
            }
            if (event.key === ' ' || event.key === 'Enter') {
                drop(gesture.partId, gesture.at);

                return true;
            }
            const open = allowedSlots(entries);
            const next = tabAfterKey(open.map((slot) => slotKey(slot.parentId, slot.index)), gesture.at, event.key);
            const slot = open.find((candidate) => slotKey(candidate.parentId, candidate.index) === next);
            if (next === null || slot === undefined) {
                return false;
            }
            setGesture({ mode: 'carrying', partId: gesture.partId, at: next });
            const [position, of, where] = placeOf(slot, entries);
            setSaid(words.t('editor.tree.carry.over', position, of, where));

            return true;
        },
    } satisfies Record<Gesture['mode'], (event: KeyboardEvent, partId: string) => boolean>;

    // An admin handed no way to change the menu and no way to open the adding is offered nothing: every offer of a
    // row does one or the other.
    const offersFor = useCallback((partId: string): readonly MenuAction[] => {
        const edit = onEdit;
        const addInto = onAddInto;
        if (edit === null || addInto === null) {
            return [];
        }
        const doers: OfferDoers<void> = { edit, addInto };

        return rowOffers(tree, descriptions, partId, (title) => words.t('editor.tree.copyTitle', title)).map((made) => ({
            key: made.adds === null ? made.kind : `${made.kind}:${made.adds.code}`,
            label: words.t(made.phrase),
            icon: made.glyph,
            tone: made.destroys ? 'danger' : 'neutral',
            disabled: made.disabled,
            onSelect: () => made.taken(doers),
        }));
    }, [tree, descriptions, words, onEdit, onAddInto]);

    const actions: TreeActions = {
        select: (partId) => onSelect(partId),
        focused: (partId) => setFocused(partId),
        toggle: (partId) => setCollapsed((shut) => {
            const next = new Set(shut);
            if (!next.delete(partId)) {
                next.add(partId);
            }

            return next;
        }),
        offers: offersFor,
        key: (event, partId) => {
            if (onKey[gesture.mode](event, partId)) {
                event.preventDefault();
            }
        },
        focusLeft: (event) => {
            const next = event.relatedTarget;
            const inside = next instanceof Node && event.currentTarget instanceof Node && event.currentTarget.contains(next);
            if (!inside && gesture.mode === 'carrying') {
                setGesture(IDLE);
            }
        },
        dragStart: (event, partId) => {
            if (onEdit === null) {
                return;
            }
            const transfer = event.dataTransfer;
            if (transfer) {
                transfer.setData('text/plain', partId);
                transfer.effectAllowed = 'move';
            }
            stopDrawing();
            drawing.current = setTimeout(() => {
                drawing.current = null;
                setGesture({ mode: 'dragging', partId, over: null });
            }, DRAWN_AFTER_MS);
        },
        dragEnd: () => {
            stopDrawing();
            setGesture(IDLE);
        },
        dragOver: (event, slot) => {
            if (gesture.mode !== 'dragging') {
                return;
            }
            event.preventDefault();
            if (event.dataTransfer) {
                event.dataTransfer.dropEffect = 'move';
            }
            const over = slotKey(slot.parentId, slot.index);
            if (gesture.over !== over) {
                setGesture({ mode: 'dragging', partId: gesture.partId, over });
            }
        },
        dragLeave: (slot) => {
            if (gesture.mode === 'dragging' && gesture.over === slotKey(slot.parentId, slot.index)) {
                setGesture({ mode: 'dragging', partId: gesture.partId, over: null });
            }
        },
        drop: (event, slot) => {
            if (gesture.mode !== 'dragging') {
                return;
            }
            event.preventDefault();
            putDown(gesture.partId, slot);
            setGesture(IDLE);
        },
    };

    return {
        gesture,
        entries,
        tabStop,
        said,
        actions,
        register: (partId, element) => {
            if (element === null) {
                elements.current.delete(partId);
            } else {
                elements.current.set(partId, element);
            }
        },
    };
}
