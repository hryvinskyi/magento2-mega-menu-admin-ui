/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { DraftLoading, LoadedDraft } from './ports.ts';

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
