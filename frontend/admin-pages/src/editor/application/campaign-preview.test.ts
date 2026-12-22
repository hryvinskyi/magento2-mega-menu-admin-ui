/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { campaignVersion, loadAnswer, loadedBase } from '../../test/editor-document-fixtures.ts';
import { parseLoadedDraft } from '../adapters/editor-client.ts';

const sale = campaignVersion();
const loaded = { ...loadAnswer(2), version: sale, previewToken: 'new' };
const source = { version: 40, revision: 2, baseKey: loadedBase.baseKey };

for (const [reason, change] of Object.entries({
    'another version': { version: { ...sale, id: 41 } },
    'a regular draft': { version: { ...sale, kind: 'draft' } },
    'a newer revision': { revision: 3 },
    'a different regular menu': { baseKey: 'changed' },
    'a missing copy': { previewToken: null },
})) {
    it('refuses to renew a campaign preview with ' + reason, async () => {
        const { replacementToken } = await import('./campaign-preview.ts');
        assert.equal(replacementToken(source, parseLoadedDraft({ ...loaded, ...change }, '$')), null);
    });
}
