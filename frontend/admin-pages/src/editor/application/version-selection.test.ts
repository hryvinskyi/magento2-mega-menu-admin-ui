/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createLatestRequest } from '@hryvinskyi/admin-ui';
import { startingDesign, startingPlacement } from '../../test/draft-fixtures.ts';
import { loadedBase, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { readDraft, type EditorEvent } from './editor-state.ts';
import type { MenuVersion } from '../domain/menu-versions.ts';

const draft: MenuVersion = { id: 31, kind: 'draft', name: 'Regular menu', note: '', startsAt: null, endsAt: null, revision: 1 };

for (const version of [{ ...draft, id: 40 }, { ...draft, kind: 'campaign' as const }]) {
    it(`keeps an unexpected ${version.kind} #${version.id} out of the selected draft's save session`, async () => {
        const events: EditorEvent[] = [];
        const loading = { read: async () => ({
            version, tree: treeOf(storedBar()), design: startingDesign(), placement: startingPlacement(),
            ...loadedBase, revision: version.revision, changed: 0,
        }) };
        await readDraft(loading, createLatestRequest(() => undefined), event => events.push(event), draft.id);
        assert.deepEqual(events.map(event => event.type), ['reading', 'unread']);
    });
}
