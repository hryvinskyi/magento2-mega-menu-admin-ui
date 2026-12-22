/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** Says what one change took apart, and puts the menu back as it was before it. */
import type { JSX } from 'preact';
import { MessageStrip, usePage, type Translator } from '@hryvinskyi/admin-ui';
import type { Conversion, ConversionKind, Converted } from '../domain/conversion.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { LinkedThings } from '../domain/linked-things.ts';
import type { Tree } from '../domain/tree.ts';
import { useLinked } from './linked-naming.ts';
import { useTitleView } from './title-view.ts';
import { rowName } from './tree-row-words.ts';

/** How many of the parts taken out are named before the rest are counted. */
const NAMED = 3;

export interface UndoStripProps {
    readonly converted: Converted;
    readonly descriptions: Descriptions;
    /** Puts the menu back as it was before the change. */
    readonly onUndo: (previous: Tree) => void;
    readonly onDismiss: () => void;
}

interface Naming {
    readonly translator: Translator;
    readonly descriptions: Descriptions;
    readonly linked: LinkedThings;
    readonly view: string;
}

type Sentences = { readonly [K in ConversionKind]: (made: Conversion<K>, naming: Naming) => string };

const SENTENCES: Sentences = {
    deleted: ({ part }, { translator: { t }, descriptions, linked, view }) =>
        t('editor.undo.deleted', rowName(t, descriptions, part, linked, view)),
    takenOut: ({ parts }, { translator, descriptions, linked, view }) => {
        const { t, tn, list } = translator;
        const named = parts.slice(0, NAMED).map((part) => t('editor.undo.name', rowName(t, descriptions, part, linked, view)));
        const rest = parts.length - named.length;

        return tn('editor.undo.takenOut', parts.length, list(rest === 0 ? named : [...named, t('editor.undo.more', rest)]));
    },
    links: ({ count }, { translator }) => translator.tn('editor.undo.links', count),
    items: ({ count }, { translator }) => translator.tn('editor.undo.items', count),
    settings: ({ count }, { translator }) => translator.tn('editor.undo.settings', count),
};

const sentenceOf = <K extends ConversionKind>(made: Conversion<K>, naming: Naming): string =>
    SENTENCES[made.kind](made, naming);

export function UndoStrip({ converted, descriptions, onUndo, onDismiss }: UndoStripProps): JSX.Element {
    const { translator } = usePage();
    const naming = { translator, descriptions, linked: useLinked(), view: useTitleView().code };

    return (
        <div class="mega-menu-undo">
            <MessageStrip
                tone="info"
                role="status"
                action={{ label: translator.t('editor.block.undo'), onClick: () => onUndo(converted.previous) }}
                onDismiss={onDismiss}
            >
                {sentenceOf(converted.made, naming)}
            </MessageStrip>
        </div>
    );
}
