/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor says above its regions: why the saving of the draft has stopped, that a save the person asked for
 * has landed, where the publishing stands, and why the last change was refused.
 *
 * The saving the screen does by itself says nothing here: whether a change is not saved yet is the header's badge,
 * so the regions under these lines do not move each time a save starts or lands. A save the person asked for is
 * answered with a line until they change the menu again or dismiss it. A save that stops the saving reads
 * differently for each reason, because each asks something different of the person: mend the part the engine named,
 * or decide between their work and someone else's — which carries an action, since reading the menu again is then
 * the only way on and loses what is on the screen. A save that failed as a request offers to be sent again, unless
 * the session or the role is what refused it.
 *
 * The publishing says nothing until a person asks for it, and then says where the menu went live, or the engine's own
 * reason for publishing nothing, which is no failure of the request and does not read as one. Every line can be
 * dismissed.
 */
import type { JSX } from 'preact';
import {
    canRetry,
    failureText,
    MessageStrip,
    useKit,
    usePage,
    worded,
    type MessageAction,
    type Tone,
    type Translator,
} from '@hryvinskyi/admin-ui';
import type { SaveStanding, SaveStandingKind } from '../application/editor-state.ts';
import type { PublishStanding, PublishStandingKind } from '../application/publishing.ts';
import type { Place } from '../domain/kind-descriptions.ts';
import type { Refusal } from '../domain/tree-changes.ts';
import { PLACE_PHRASES, refusalSentence } from './refusal-sentences.ts';

export interface EditorStripsProps {
    readonly savedMessage?: string | undefined;
    readonly standing: SaveStanding;
    /** Where the publishing of the menu stands. */
    readonly publishing: PublishStanding;
    /** What a publish that went through is answered with. */
    readonly published: string;
    /** What the save stands in the way of; nothing while it does not. */
    readonly blocked?: string | undefined;
    /** Why the last change was refused by the kinds; null when the last one was not. */
    readonly refusal: Refusal | null;
    /** What a kind of part, or a shape of submenu, is called on the screen. */
    readonly labelOf: (code: string) => string;
    /** Reads the menu again, losing what is on the screen. */
    readonly onReload: () => void;
    /** Sends the save that failed again; null when nothing is saved from this screen. */
    readonly onRetry: (() => void) | null;
    /** Says no more of the saving. */
    readonly onDismissSave: () => void;
    readonly onDismissPublish: () => void;
    readonly onDismissBlocked?: (() => void) | undefined;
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
    readonly savedMessage?: string | undefined;
    readonly published: string;
    readonly words: Translator;
    readonly kit: Translator;
    readonly onReload: () => void;
    readonly onRetry: (() => void) | null;
}

const said: { readonly [K in SaveStandingKind]: (standing: SaveStanding<K>, said: SaidWith) => SaidSave | null } = {
    fresh: () => null,
    sending: () => null,
    saved: (standing, { words, savedMessage }) => (standing.asked
        ? { tone: 'success', line: savedMessage ?? words.t('editor.save.saved') }
        : null),
    refusedTree: (standing, { words }) => ({
        tone: 'warning',
        line: words.t('editor.save.refusedTree', standing.path),
    }),
    refusedDesign: (_standing, { words }) => ({ tone: 'warning', line: words.t('editor.save.refusedDesign') }),
    refusedPlacement: (_standing, { words }) => ({ tone: 'warning', line: words.t('editor.save.refusedPlacement') }),
    stale: (_standing, { words, onReload }) => ({
        tone: 'warning',
        line: words.t('editor.save.stale'),
        action: { label: words.t('editor.save.reload'), onClick: onReload },
    }),
    failed: (standing, { words, kit, onRetry }) => ({
        tone: 'error',
        line: failureText(standing.failure, kit, words.t('editor.save.failed')),
        ...(onRetry === null || !canRetry(standing.failure)
            ? {}
            : { action: { label: kit.t('kit.state.retry'), onClick: onRetry } }),
    }),
};

const saidSave = <K extends SaveStandingKind>(standing: SaveStanding<K>, about: SaidWith): SaidSave | null =>
    said[standing.kind](standing, about);

const publishSays: {
    readonly [K in PublishStandingKind]: (standing: PublishStanding<K>, said: SaidWith) => SaidSave | null;
} = {
    fresh: () => null,
    scheduled: () => null,
    timeNotAhead: (_standing, { words }) => ({ tone: 'error', line: words.t('schedule.invalid') }),
    sending: (_standing, { words }) => ({ tone: 'info', line: words.t('editor.publish.sending') }),
    published: (_standing, { published: line }) => ({ tone: 'success', line }),
    nothingToPublish: (_standing, { words }) => ({
        tone: 'info',
        line: words.t('editor.publish.nothingToPublish'),
    }),
    failed: (standing, { words, kit }) => ({
        tone: 'error',
        line: failureText(standing.failure, kit, words.t('editor.publish.failed')),
    }),
};

const saidPublish = <K extends PublishStandingKind>(standing: PublishStanding<K>, about: SaidWith): SaidSave | null =>
    publishSays[standing.kind](standing, about);

export function EditorStrips(props: EditorStripsProps): JSX.Element | null {
    const { standing, publishing, published, blocked, refusal, labelOf, onReload, onRetry } = props;
    const { translator: kit } = useKit();
    const { translator: words } = usePage();
    const about = { words, kit, onReload, onRetry, savedMessage: props.savedMessage, published };
    const saving = saidSave(standing, about);
    const publish = saidPublish(publishing, about);
    const refused = refusal === null
        ? null
        : worded(words, refusalSentence(refusal, {
            label: labelOf,
            place: (place: Place): string => words.t(PLACE_PHRASES[place]),
        }));
    if (saving === null && publish === null && refused === null && blocked === undefined) {
        return null;
    }

    return (
        <div class="mega-menu-editor__strips">
            {refused === null ? null : (
                <MessageStrip tone="warning" role="alert" onDismiss={props.onDismissRefusal}>{refused}</MessageStrip>
            )}
            {saving === null ? null : (
                <MessageStrip tone={saving.tone} action={saving.action} onDismiss={props.onDismissSave}>
                    {saving.line}
                </MessageStrip>
            )}
            {blocked === undefined ? null : (
                <MessageStrip tone="warning" onDismiss={props.onDismissBlocked}>{blocked}</MessageStrip>
            )}
            {publish === null ? null : (
                <MessageStrip tone={publish.tone} onDismiss={props.onDismissPublish}>{publish.line}</MessageStrip>
            )}
        </div>
    );
}
