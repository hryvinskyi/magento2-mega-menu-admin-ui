/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { DraftKeeping } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import type { DraftContent, DraftLoading, LoadedDraft } from './ports.ts';

interface CampaignSource {
    readonly version: number;
    readonly revision: number;
    readonly baseKey: string;
}

export interface CampaignPreview extends CampaignSource {
    readonly token: string | null;
    readonly loading: DraftLoading;
}

/** A renewed copy must describe the very same campaign over the same regular menu. */
export function replacementToken(source: CampaignSource, loaded: LoadedDraft): string | null {
    return loaded.version?.kind === 'campaign' && loaded.version.id === source.version
        && loaded.revision === source.revision && loaded.version.revision === source.revision
        && loaded.baseKey === source.baseKey ? loaded.previewToken ?? null : null;
}

/**
 * Keeps nothing new: a campaign nobody may change is read again, and the copy the shop made of it then is drawn. It
 * fails when the campaign, or the regular menu under it, is not the one on the screen any more.
 */
export const rereadCampaign = (source: CampaignPreview): DraftKeeping<DraftContent> => ({
    async keep(_content, _replacing, signal) {
        const token = replacementToken(source, await source.loading.read(signal, source.version));
        if (token === null) {
            throw new Error('The campaign on the screen is not the one the shop has now.');
        }

        return { token };
    },
});
