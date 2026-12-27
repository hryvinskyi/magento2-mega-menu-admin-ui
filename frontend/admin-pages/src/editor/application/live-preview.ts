/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the menu's preview adds to a preview that follows a draft: how the storefront has to stand beside the screen,
 * which messages bring it there, and what a draft the shop would not keep is refused for.
 */
import {
    open, outline, phone, type BarRoom, type PreviewMode, type ToThePreview,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import type { DraftKeeping as PreviewedDraftKeeping } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import type { Tree } from '../domain/tree.ts';
import type { DraftContent } from './ports.ts';

/** The token a draft is kept under, or the place of the fault for which the engine would not read its tree. */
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

/**
 * The menu's messages that follow the mode, which the preview tells by itself.
 *
 * A frame report updates the category for replay. Only a deliberate change asks the frame to switch tabs.
 */
export function instructions(next: WantedPreview, before?: WantedPreview): ToThePreview[] {
    const messages: ToThePreview[] = [];
    const changedMode = before?.mode !== next.mode;
    const picked = next.mode === 'edit' && (before?.selected !== next.selected || before.top !== next.top);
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

/**
 * The keeping of the menu's drafts as the preview asks for it.
 *
 * @param whereIs The place of a fault the engine found in a tree, in the words the person knows it by
 */
export const refusedByPlace = (
    keeping: DraftKeeping,
    whereIs: (path: string, tree: Tree) => string,
): PreviewedDraftKeeping<DraftContent> => ({
    async keep(content, replacing, signal) {
        const answer = await keeping.keep(content, replacing, signal);

        return 'path' in answer ? { refusal: whereIs(answer.path, content.tree) } : answer;
    },
});
