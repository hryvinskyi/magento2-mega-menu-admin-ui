/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Campaigns, DraftSaving } from './ports.ts';
import type { MenuVersion, VersionKind } from '../domain/menu-versions.ts';

interface Targets {
    readonly draft: DraftSaving;
    readonly campaigns?: Campaigns | undefined;
    readonly current: () => { version: MenuVersion; baseKey: string };
}

const gateways: Record<VersionKind, (targets: Targets) => DraftSaving | null> = {
    draft: targets => targets.draft,
    regular: () => null,
    campaign: ({ campaigns, current }) => campaigns ? {
        async save(content, revision, signal) {
            const { version, baseKey } = current();
            const answer = await campaigns.saveCampaign({
                version: version.id, revision, tree: content.tree, name: version.name, baseKey, preserveSchedule: true,
            }, signal);
            if (answer.kind === 'tooLong') throw new Error('Stored campaign name refused');
            if (answer.kind !== 'saved') return answer;
            return { kind: 'saved', revision: answer.version.revision, headers: [] };
        },
    } : null,
};

export const versionSaving = (kind: VersionKind, targets: Targets) => gateways[kind](targets);
