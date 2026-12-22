/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor says above its regions: why the saving of the draft has stopped, and why the last change was
 * refused.
 *
 * The saving the screen does by itself says nothing here — the header's badge says whether a change is not saved
 * yet — so the regions do not move each time a save starts or lands. The answers that stop the saving read as
 * different sentences, because they ask different things of the person: mend the part, or decide between their work
 * and someone else's.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { editorWording } from '../../test/editor-document-fixtures.ts';
import { drawInPage } from '../../test/editor-harness.tsx';
import type { SaveStanding } from '../application/editor-state.ts';
import type { PublishStanding } from '../application/publishing.ts';
import type { Refusal } from '../domain/tree-changes.ts';
import { EditorStrips } from './EditorStrips.tsx';

afterEach(cleanup);

interface Drawn {
    readonly reloads: number;
    readonly dismissals: number;
    readonly retries: number;
    readonly quieted: number;
    readonly unpublished: number;
}

/**
 * The strips of a screen standing where `standing` says, with `refusal` the last change refused and `publishing` where
 * the publishing stands: nothing is published until a person asks for it.
 */
function draw(
    standing: SaveStanding,
    refusal: Refusal | null = null,
    publishing: PublishStanding = { kind: 'fresh' }
): Drawn {
    const counted = { reloads: 0, dismissals: 0, retries: 0, quieted: 0, unpublished: 0 };
    drawInPage(
        <EditorStrips
            standing={standing}
            publishing={publishing}
            published=""
            onDismissPublish={(): void => {
                counted.unpublished += 1;
            }}
            refusal={refusal}
            labelOf={(code: string): string => (code === 'links' ? 'Links' : code)}
            onReload={(): void => {
                counted.reloads += 1;
            }}
            onDismissRefusal={(): void => {
                counted.dismissals += 1;
            }}
            onRetry={(): void => {
                counted.retries += 1;
            }}
            onDismissSave={(): void => {
                counted.quieted += 1;
            }}
        />,
    );

    return counted;
}

describe('where the saving of the draft stands', () => {
    const quiet: readonly (readonly [string, SaveStanding])[] = [
        ['while nothing has been saved or refused', { kind: 'fresh' }],
        ['while a save is on its way', { kind: 'sending' }],
        ['once the server accepted a save the screen sent by itself', { kind: 'saved', at: 1_767_225_600_000, asked: false }],
    ];

    for (const [when, standing] of quiet) {
        it(`draws nothing above the regions ${when}, so nothing below it moves`, () => {
            draw(standing);

            assert.ok(document.querySelector('.mega-menu-editor__strips') === null, 'no strip is drawn');
        });
    }

    it('names the place the engine refused, and leaves the person to mend it', () => {
        const counted = draw({ kind: 'refusedTree', path: 'kids[0].kids[0].ident' });

        assert.equal(
            screen.getByText(/^editor\.save\.refusedTree/).textContent,
            'editor.save.refusedTree kids[0].kids[0].ident %2 %3',
        );
        assert.ok(screen.queryByRole('button', { name: editorWording('editor.save.reload') }) === null);
        fireEvent.click(screen.getByRole('button', { name: 'kit.strip.dismiss' }));
        assert.equal(counted.quieted, 1);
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

    it('offers to try a failed save again, and lets the person dismiss what it says', () => {
        const counted = draw({ kind: 'failed', failure: { kind: 'timeout', reason: null } });

        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        fireEvent.click(screen.getByRole('button', { name: 'kit.strip.dismiss' }));

        assert.deepEqual([counted.retries, counted.quieted], [1, 1]);
    });

    it('offers no trying again when the session or the role is what refused the save', () => {
        draw({ kind: 'failed', failure: { kind: 'forbidden', reason: null } });

        assert.equal(screen.queryByRole('button', { name: 'Try again' }), null);
    });

    it('says the draft is saved once a save the person asked for has landed, until they dismiss it', () => {
        const counted = draw({ kind: 'saved', at: 1_767_225_600_000, asked: true });

        assert.ok(screen.getByText(editorWording('editor.save.saved')));
        fireEvent.click(screen.getByRole('button', { name: 'kit.strip.dismiss' }));
        assert.equal(counted.quieted, 1);
    });
});

describe('where the publishing stands', () => {
    it('is said until the person dismisses it', () => {
        const counted = draw({ kind: 'fresh' }, null, { kind: 'nothingToPublish' });

        assert.ok(screen.getByText(editorWording('editor.publish.nothingToPublish')));
        fireEvent.click(screen.getByRole('button', { name: 'kit.strip.dismiss' }));
        assert.equal(counted.unpublished, 1);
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
