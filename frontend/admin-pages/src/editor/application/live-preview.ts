/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * How the drafts of the screen are drawn, one after another.
 *
 * An edit is drawn at once when nothing is being drawn. An edit made meanwhile waits, and the edits after it take its
 * place, so what is drawn next is always the newest draft and a drawing under way is never thrown away. What the
 * storefront shows therefore follows a person who goes on typing instead of standing still until they stop.
 */
import {
    mode, open, outline, phone, type BarRoom, type DrawnOutcome, type FromThePreview,
    type PreviewMode, type ToThePreview,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import type { DraftContent } from './ports.ts';

export type KeepAnswer = { readonly token: string } | { readonly path: string };

export interface DraftKeeping {
    keep(content: DraftContent, replacing: string | null, signal: AbortSignal): Promise<KeepAnswer>;
}

export interface DrawnDraft {
    readonly token: string;
    readonly storeId: number;
    readonly barRoom?: BarRoom;
}

export interface WantedPreview {
    readonly mode: PreviewMode;
    readonly phone: boolean;
    readonly top: string | null;
    readonly selected: string | null;
    readonly label: string;
    readonly category: number | undefined;
    readonly manual: boolean;
}

/** A frame report updates the category for replay. Only a deliberate change asks the frame to switch tabs. */
export function instructions(next: WantedPreview, before?: WantedPreview): ToThePreview[] {
    const messages: ToThePreview[] = [];
    const changedMode = before?.mode !== next.mode;
    const picked = next.mode === 'edit' && (before?.selected !== next.selected || before.top !== next.top);
    if (changedMode) {
        messages.push(mode(next.mode));
    }
    if (changedMode || picked || (next.mode === 'edit' && next.manual && next.category !== before?.category)) {
        messages.push(next.mode === 'edit' ? open(next.top, next.category) : open(null));
    }
    if (changedMode || picked || (next.mode === 'edit' && next.label !== before?.label)) {
        messages.push(next.mode === 'edit' ? outline(next.selected, next.label) : outline(null, ''));
    }
    if (changedMode || next.phone !== before?.phone || (next.phone && picked)) {
        const partId = next.selected ?? next.top;
        messages.push(phone(!next.phone || next.mode === 'try' ? { view: 'closed' }
            : partId === null ? { view: 'drawer' } : { view: 'part', partId }));
    }
    return messages;
}

type Progress =
    | { readonly kind: 'idle' | 'posting' | 'expired' | 'showing' | 'renewing' }
    | { readonly kind: 'drawn'; readonly answer: FromThePreview<'drawn'> }
    | { readonly kind: 'refused'; readonly path?: string };

export interface LivePreview {
    readonly progress: Progress;
    /** The number of the drawing, by which an answer to an older one is told and passed over. */
    readonly sequence: number;
    /** Whether the draft was changed after the drawing under way was asked for. */
    readonly waiting: boolean;
    /** Why the last draft was not drawn, until one is: the place at fault, null when none is known. */
    readonly refusal: string | null | undefined;
    readonly token: string | null;
    readonly retried: boolean;
    readonly checksRetried: boolean;
    readonly renewed: boolean;
    readonly wanted: WantedPreview;
    readonly ready: number;
}

export const initialPreview = (wanted: WantedPreview, persisted?: string | null): LivePreview => ({
    progress: { kind: persisted === undefined ? 'idle' : persisted ? 'showing' : 'refused' },
    sequence: 0, waiting: false, refusal: persisted === null ? null : undefined,
    token: persisted ?? null, retried: false, checksRetried: false, renewed: false, wanted, ready: 0,
});

interface Events {
    edit: object;
    /** The drawing under way has ended and a newer draft waits for its turn. */
    newest: object;
    checksExpired: { token: string };
    kept: { sequence: number; answer: KeepAnswer };
    failed: { sequence: number };
    want: { wanted: WantedPreview };
    visit: object;
    ready: object;
    drawn: { answer: FromThePreview<'drawn'> };
}

type Event<K extends keyof Events = keyof Events> = {
    [P in K]: { type: P } & Events[P]
}[K];

/** The drawing ended without a picture. A draft that waits is about to be drawn, so nothing is said of this one. */
const stop = (state: LivePreview, path?: string): LivePreview => ({
    ...state,
    progress: { kind: 'refused', ...(path !== undefined && { path }) },
    refusal: state.waiting ? state.refusal : path ?? null,
});

const started = (state: LivePreview): LivePreview => ({
    ...state, sequence: state.sequence + 1, waiting: false, retried: false, checksRetried: false, renewed: false,
    progress: { kind: 'posting' },
});

/** Whether a drawing is under way. A page that has not loaded yet draws nothing, and takes the newest draft when it has. */
const busy = ({ progress, ready }: LivePreview): boolean =>
    progress.kind === 'posting' || progress.kind === 'expired' || (progress.kind === 'showing' && ready > 0);

const outcomes: Record<DrawnOutcome, (state: LivePreview, answer: FromThePreview<'drawn'>) => LivePreview> = {
    shown: (state, answer) => ({
        ...state, retried: false, renewed: false, refusal: undefined, progress: { kind: 'drawn', answer },
    }),
    expired: state => state.retried ? stop(state) : {
        ...state, sequence: state.sequence + 1, waiting: false, retried: true, progress: { kind: 'expired' },
    },
    refused: state => state.renewed ? stop(state) : {
        ...state, renewed: true, progress: { kind: 'renewing' },
    },
};

const reduce: { [K in keyof Events]: (state: LivePreview, event: Event<K>) => LivePreview } = {
    edit: state => busy(state) ? { ...state, waiting: true } : started(state),
    newest: state => state.waiting && (state.progress.kind === 'drawn' || state.progress.kind === 'refused')
        ? started(state) : state,
    checksExpired: (state, event) => state.progress.kind !== 'drawn' || state.checksRetried || state.token !== event.token
        ? state : { ...state, sequence: state.sequence + 1, retried: true, checksRetried: true, progress: { kind: 'expired' } },
    kept: (state, { sequence, answer }) => {
        if (sequence !== state.sequence || !['posting', 'expired'].includes(state.progress.kind)) {
            return state;
        }
        return 'path' in answer
            ? stop(state, answer.path)
            : { ...state, token: answer.token, progress: { kind: 'showing' } };
    },
    failed: (state, { sequence }) => sequence === state.sequence ? stop(state) : state,
    want: (state, { wanted }) => ({ ...state, wanted }),
    visit: state => ({
        ...state, ready: 0,
        progress: state.progress.kind === 'drawn' || state.progress.kind === 'renewing'
            ? { kind: 'showing' } : state.progress,
    }),
    ready: state => ({
        ...state, ready: state.ready + 1,
        progress: state.progress.kind === 'drawn' ? { kind: 'showing' } : state.progress,
    }),
    drawn: (state, { answer }) => state.progress.kind === 'showing' && state.ready && answer.token === state.token
        ? outcomes[answer.outcome](state, answer) : state,
};

const transition = <K extends keyof Events>(state: LivePreview, event: Event<K>): LivePreview =>
    reduce[event.type](state, event);

export const livePreview = (state: LivePreview, event: Event): LivePreview => transition(state, event);
