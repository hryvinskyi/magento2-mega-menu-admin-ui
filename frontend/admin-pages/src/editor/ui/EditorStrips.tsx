/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor says above its regions: where the saving of the draft stands, and why the last change was refused.
 *
 * The saving says nothing until there is something to say, and each of the three answers a save can give reads
 * differently, because each asks something different of the person: nothing at all, mend the part the engine named,
 * or decide between their work and someone else's — which is the one that carries an action, since reading the menu
 * again is then the only way on and loses what is on the screen.
 */
import type { JSX } from 'preact';
import {
    failureText,
    localeTag,
    MessageStrip,
    useKit,
    usePage,
    worded,
    type MessageAction,
    type Tone,
    type Translator,
} from '@hryvinskyi/admin-ui';
import type { SaveStanding, SaveStandingKind } from '../application/editor-state.ts';
import type { Place } from '../domain/kind-descriptions.ts';
import type { Refusal } from '../domain/tree-changes.ts';
import { PLACE_PHRASES, refusalSentence } from './refusal-sentences.ts';

export interface EditorStripsProps {
    readonly standing: SaveStanding;
    /** Why the last change was refused by the kinds; null when the last one was not. */
    readonly refusal: Refusal | null;
    /** What a kind of part, or a shape of submenu, is called on the screen. */
    readonly labelOf: (code: string) => string;
    /** Reads the menu again, losing what is on the screen. */
    readonly onReload: () => void;
    readonly onDismissRefusal: () => void;
}

/** What the screen says about the saving: nothing, or a line in a tone, with an action where there is one. */
interface SaidSave {
    readonly tone: Tone;
    readonly line: string;
    readonly action?: MessageAction;
}

/** What each sentence of the saving is built from. */
interface SaidWith {
    readonly words: Translator;
    readonly kit: Translator;
    /** The time of day a moment reads as, in the admin's locale. */
    readonly time: (at: number) => string;
    readonly onReload: () => void;
}

const said: { readonly [K in SaveStandingKind]: (standing: SaveStanding<K>, said: SaidWith) => SaidSave | null } = {
    fresh: () => null,
    sending: (_standing, { words }) => ({ tone: 'info', line: words.t('editor.save.sending') }),
    saved: (standing, { words, time }) => ({ tone: 'success', line: words.t('editor.save.saved', time(standing.at)) }),
    refusedTree: (standing, { words }) => ({
        tone: 'warning',
        line: words.t('editor.save.refusedTree', standing.path),
    }),
    stale: (_standing, { words, onReload }) => ({
        tone: 'warning',
        line: words.t('editor.save.stale'),
        action: { label: words.t('editor.save.reload'), onClick: onReload },
    }),
    failed: (standing, { words, kit }) => ({
        tone: 'error',
        line: failureText(standing.failure, kit, words.t('editor.save.failed')),
    }),
};

const saidSave = <K extends SaveStandingKind>(standing: SaveStanding<K>, about: SaidWith): SaidSave | null =>
    said[standing.kind](standing, about);

export function EditorStrips({ standing, refusal, labelOf, onReload, onDismissRefusal }: EditorStripsProps): JSX.Element | null {
    const { locale, translator: kit } = useKit();
    const { translator: words } = usePage();
    const time = (at: number): string =>
        new Intl.DateTimeFormat(localeTag(locale), { timeStyle: 'short' }).format(new Date(at));
    const saving = saidSave(standing, { words, kit, time, onReload });
    const refused = refusal === null
        ? null
        : worded(words, refusalSentence(refusal, {
            label: labelOf,
            place: (place: Place): string => words.t(PLACE_PHRASES[place]),
        }));
    if (saving === null && refused === null) {
        return null;
    }

    return (
        <div class="mega-menu-editor__strips">
            {refused === null ? null : (
                <MessageStrip tone="warning" role="alert" onDismiss={onDismissRefusal}>{refused}</MessageStrip>
            )}
            {saving === null ? null : (
                <MessageStrip tone={saving.tone} action={saving.action}>{saving.line}</MessageStrip>
            )}
        </div>
    );
}
