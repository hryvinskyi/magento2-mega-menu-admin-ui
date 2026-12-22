/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The icons of the shop's sets, as the editor's endpoints answer them: asked by set, words and how many to skip, read
 * with what the set is drawn by, and nothing of what a drawing may not carry.
 */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { READ_DEADLINE_MS } from '@hryvinskyi/admin-ui';
import { editorUrl } from '../../test/editor-document-fixtures.ts';
import { scriptedClient } from '../../test/scripted-client.ts';
import { pageIconFinding } from './icon-client.ts';

const signal = new AbortController().signal;

it('asks for the icons of a set by words and reads them with the attributes a drawing has, leaving out any other', async () => {
    const script = scriptedClient();
    const answer = pageIconFinding(script.client, (key) => editorUrl(key) + '?view=1')
        .find({ set: 'lines', words: 'gift & card', from: 120 }, signal);

    assert.deepEqual(script.requests[0], {
        method: 'get',
        url: editorUrl('icons') + '?view=1&set=lines&words=gift+%26+card&offset=120',
        body: undefined,
        timeoutMs: READ_DEADLINE_MS,
    });
    script.answer({
        viewBox: '0 0 24 24',
        attributes: { fill: 'none', 'stroke-width': '2', width: '24', onload: 'alert(1)' },
        icons: [{ name: 'gift', paths: ['M1 1h2', 'M3 3h2'] }],
        sets: [{ code: 'shapes', found: 0 }, { code: 'lines', found: 121 }],
    });
    assert.deepEqual(await answer, {
        look: { viewBox: '0 0 24 24', attributes: { fill: 'none', 'stroke-width': '2' } },
        icons: [{ name: 'gift', paths: ['M1 1h2', 'M3 3h2'] }],
        sets: [{ code: 'shapes', found: 0 }, { code: 'lines', found: 121 }],
    });
});

it('asks for one icon by its set and name, which is nothing when the set has none of that name', async () => {
    const script = scriptedClient();
    const finding = pageIconFinding(script.client, editorUrl);
    const look = { viewBox: '0 0 24 24', attributes: { fill: 'none' } };
    const house = finding.named('lines', 'house', signal);

    assert.equal(script.requests[0]?.url, editorUrl('icon') + '?set=lines&name=house');
    script.answer({ ...look, icons: [{ name: 'house', paths: ['M1 1h2'] }] });
    assert.deepEqual(await house, { look, icon: { name: 'house', paths: ['M1 1h2'] } });
    const gone = finding.named('lines', 'gone', signal);
    script.answer({ ...look, icons: [] });
    assert.equal(await gone, null);
});
