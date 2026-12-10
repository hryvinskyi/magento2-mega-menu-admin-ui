/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor says above its regions: where the saving of the draft stands, and why the last change was refused.
 *
 * The three answers of a save read as three different sentences, because they ask three different things of the
 * person: nothing at all, mend the part, or decide between their work and someone else's.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { editorWording } from '../../test/editor-document-fixtures.ts';
import { drawInPage } from '../../test/editor-harness.tsx';
import type { SaveStanding } from '../application/editor-state.ts';
import type { Refusal } from '../domain/tree-changes.ts';
import { EditorStrips } from './EditorStrips.tsx';

afterEach(cleanup);

interface Drawn {
    readonly reloads: number;
    readonly dismissals: number;
}

/**
 * The strips of a screen standing where `standing` says, with `refusal` the last change refused and nothing
 * published, which is where a screen stands until a person asks for it.
 */
function draw(standing: SaveStanding, refusal: Refusal | null = null): Drawn {
    const counted = { reloads: 0, dismissals: 0 };
    drawInPage(
        <EditorStrips
            standing={standing}
            publishing={{ kind: 'fresh' }}
            refusal={refusal}
            labelOf={(code: string): string => (code === 'links' ? 'Links' : code)}
            onReload={(): void => {
                counted.reloads += 1;
            }}
            onDismissRefusal={(): void => {
                counted.dismissals += 1;
            }}
        />,
    );

    return counted;
}

describe('where the saving of the draft stands', () => {
    it('says nothing at all while nothing has been saved or refused', () => {
        draw({ kind: 'fresh' });

        assert.equal(screen.queryByText(/^editor\.save\./), null);
    });

    it('says when it last saved, once the server accepted a save', () => {
        draw({ kind: 'saved', at: 1_767_225_600_000 });

        assert.match(screen.getByText(/^editor\.save\.saved/).textContent ?? '', /^editor\.save\.saved \d{1,2}[:.]\d{2}/);
    });

    it('says the menu is being saved while a save is on its way', () => {
        draw({ kind: 'sending' });

        assert.ok(screen.getByText(editorWording('editor.save.sending')));
    });

    it('names the place the engine refused, and leaves the person to mend it', () => {
        draw({ kind: 'refusedTree', path: 'kids[0].kids[0].ident' });

        assert.equal(
            screen.getByText(/^editor\.save\.refusedTree/).textContent,
            'editor.save.refusedTree kids[0].kids[0].ident %2 %3',
        );
        assert.equal(screen.queryByRole('button', { name: editorWording('editor.save.reload') }), null);
    });

    it('offers to read the menu again, saying what that loses, once someone else has saved it', () => {
        const counted = draw({ kind: 'stale' });

        assert.ok(screen.getByText(editorWording('editor.save.stale')));
        fireEvent.click(screen.getByRole('button', { name: editorWording('editor.save.reload') }));

        assert.equal(counted.reloads, 1);
    });

    it('says the save failed in the page’s own words, whatever the server answered', () => {
        draw({ kind: 'failed', failure: { kind: 'network', reason: null } });

        assert.ok(screen.getByText(editorWording('editor.save.failed')));
    });
});

describe('a change the kinds refused', () => {
    it('is said in the page’s words, naming the kind and the place it may not stand in', () => {
        const counted = draw({ kind: 'fresh' }, { code: 'kind-may-not-stand-here', partId: 'b1', kind: 'links', place: 'top' });

        assert.equal(
            screen.getByText(/^editor\.refused\.kindMayNotStandHere/).textContent,
            `editor.refused.kindMayNotStandHere Links ${editorWording('editor.place.top')} %3`,
        );
        fireEvent.click(screen.getByRole('button', { name: 'kit.strip.dismiss' }));

        assert.equal(counted.dismissals, 1);
    });

    it('is said for a refusal about a part rather than a kind too', () => {
        draw({ kind: 'fresh' }, { code: 'part-inside-itself', partId: 'i_bags' });

        assert.ok(screen.getByText(/^editor\.refused\.partInsideItself/));
    });
});
