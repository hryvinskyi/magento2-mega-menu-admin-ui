/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Choosing any icon of the shop's sets for a part: the drawer behind "All icons", what it writes, what it leaves as
 * it was, and how an icon chosen there stands in the form.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { editorWording } from '../../test/editor-document-fixtures.ts';
import { drawInPage } from '../../test/editor-harness.tsx';
import { fakeTime } from '../../test/fake-time.ts';
import { designedDescriptions } from '../../test/own-design-fixtures.ts';
import { SEARCH_AFTER_MS } from '../application/adding.ts';
import type { FoundIcons, IconFinding, IconQuery } from '../application/ports.ts';
import { partKind } from '../domain/kind-descriptions.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import { BesideTheTitle } from './BesideTheTitle.tsx';
import { IconPortsContext } from './icon-ports.ts';

afterEach(cleanup);

const t = (key: string): string => editorWording(key);
const LOOK = { viewBox: '0 0 24 24', attributes: { fill: 'none', stroke: 'currentColor' } };
const drawing = (name: string) => ({ name, paths: ['M0 0h' + String(name.length)] });
const answerOf = (names: readonly string[], lines = names.length, shapes = 5): FoundIcons => ({
    look: LOOK,
    icons: names.map(drawing),
    sets: [{ code: 'shapes', found: shapes }, { code: 'lines', found: lines }],
});

const beside = partKind(designedDescriptions(), 'item')?.designFields?.find((one) => one.name === 'ic');

interface Drawn {
    readonly written: (StoredObject | undefined)[];
    readonly asked: IconQuery[];
    /** Stops typing for long enough. */
    pause(): void;
    /** Answers the search asked for at a place in the order they were asked. */
    answer(at: number, answer: FoundIcons | Error): Promise<void>;
}

function drawn(value: StoredObject, finding = true): Drawn {
    assert.ok(beside !== undefined, 'an item has something beside its title');
    const field = beside;
    const written: (StoredObject | undefined)[] = [];
    const asked: IconQuery[] = [];
    const answers: { resolve(answer: FoundIcons): void; reject(error: Error): void }[] = [];
    const time = fakeTime();
    const icons: IconFinding = {
        find: (query) => {
            asked.push(query);

            return new Promise((resolve, reject) => void answers.push({ resolve, reject }));
        },
        named: (_set, name) => Promise.resolve({ look: LOOK, icon: drawing(name) }),
    };
    function Host(): JSX.Element {
        const [record, setRecord] = useState<StoredObject | undefined>(value);

        return (
            <BesideTheTitle
                id="beside"
                field={field}
                value={record}
                pictures={null}
                onChange={(next): void => {
                    written.push(next);
                    setRecord(next);
                }}
            />
        );
    }
    drawInPage(
        <IconPortsContext.Provider value={{ finding: finding ? icons : null, timers: time.timers, logger: { error: () => undefined } }}>
            <Host />
        </IconPortsContext.Provider>
    );

    return {
        written,
        asked,
        pause: () => time.advance(SEARCH_AFTER_MS),
        async answer(at, answer): Promise<void> {
            await waitFor(() => assert.ok(answers.length > at, 'the search is on its way'));
            if (answer instanceof Error) {
                answers[at]?.reject(answer);
            } else {
                answers[at]?.resolve(answer);
            }
            await new Promise((done) => setTimeout(done, 0));
        },
    };
}

const HOUSE: StoredObject = { k: 'icon', v: 'house', set: 'lines', pos: 'above' };
const allIcons = (): HTMLElement => screen.getByRole('button', { name: t('editor.partDesign.allIcons') });
const drawer = () => within(screen.getByRole('dialog', { name: t('editor.icons.title') }));
const search = (): HTMLElement => drawer().getByRole('searchbox', { name: t('editor.icons.search') });
const shown = (): (string | null)[] => drawer().getAllByRole('option').map((one) => one.getAttribute('aria-label'));
const option = (name: string): HTMLElement => drawer().getByRole('option', { name });
const type = (words: string): void => void fireEvent.input(search(), { target: { value: words } });

describe('an icon chosen from a set', () => {
    it('stands in the form as the chosen one, named with its set, beside the menu’s own of which none is chosen', () => {
        drawn({ k: 'icon', v: 'star', set: 'lines' });

        const chosen = within(screen.getByRole('group', { name: t('editor.partDesign.icon') }))
            .getAllByRole('button', { pressed: true });

        assert.deepEqual(chosen.map((one) => one.getAttribute('aria-label')), ['editor.partDesign.iconOfSet star Line icons %3']);
        assert.ok(screen.getByText('Line icons'));
    });

    it('gives way to one of the menu’s own, which is written with no set', () => {
        const form = drawn(HOUSE);

        fireEvent.click(screen.getByRole('button', { name: 'star' }));

        assert.deepEqual(form.written, [{ k: 'icon', v: 'star', pos: 'above' }]);
        assert.ok(screen.queryByText('Line icons') === null);
    });
});

describe('the drawer of icons', () => {
    it('opens on the set and the icon chosen now, ready for words', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        await form.answer(0, answerOf(['anchor', 'gift'], 1700, 4150));

        assert.deepEqual(form.asked, [{ set: 'lines', words: '', from: 0 }]);
        assert.ok(document.activeElement === search(), 'the search has the focus');
        assert.deepEqual(
            drawer().getAllByRole('tab').map((one) => [one.textContent, one.getAttribute('aria-selected')]),
            [['Shapes4,150', 'false'], ['Line icons1,700', 'true']],
        );
        assert.deepEqual(shown(), ['house', 'anchor', 'gift']);
        assert.equal(option('house').getAttribute('aria-selected'), 'true');
    });

    it('writes the icon picked with its set, in the place the one before stood, and closes', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        await form.answer(0, answerOf(['shopping-bag']));

        fireEvent.click(option('shopping bag'));

        assert.deepEqual(form.written, [{ k: 'icon', v: 'shopping-bag', set: 'lines', pos: 'above' }]);
        assert.ok(screen.queryByRole('dialog') === null);
    });

    it('changes nothing when it is left with Escape', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        await form.answer(0, answerOf(['gift']));

        fireEvent.keyDown(option('gift'), { key: 'Escape' });

        assert.ok(screen.queryByRole('dialog') === null);
        assert.deepEqual(form.written, []);
    });

    it('asks once the typing pauses, and never shows an older answer over a newer one', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        await form.answer(0, answerOf(['anchor']));
        type('gi');
        type('gif');
        form.pause();
        type('gift');
        form.pause();

        assert.deepEqual(form.asked.map((one) => one.words), ['', 'gif', 'gift']);
        await form.answer(2, answerOf(['gift']));
        await form.answer(1, answerOf(['gif']));
        assert.deepEqual(shown(), ['gift']);
    });

    it('gives up an answer on its way as soon as other words are typed', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        type('gift');
        await form.answer(0, answerOf(['anchor']));

        assert.ok(drawer().queryAllByRole('option').length === 0);
        assert.ok(drawer().getByRole('status').textContent === t('editor.icons.loading'));
    });

    it('looks for the same words in another set at once', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        await form.answer(0, answerOf(['anchor']));
        type('gift');
        form.pause();
        await form.answer(1, answerOf(['gift']));

        fireEvent.click(drawer().getByRole('tab', { name: /Shapes/ }));

        assert.deepEqual(form.asked[2], { set: 'shapes', words: 'gift', from: 0 });
    });

    it('says when nothing is found', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        await form.answer(0, answerOf(['anchor']));
        type('zebra');
        form.pause();
        await form.answer(1, answerOf([]));

        assert.ok(drawer().getByText('editor.icons.none zebra %2 %3'));
        assert.ok(drawer().queryByRole('listbox') === null);
    });

    it('says when the shop could not be asked, and asks the same again', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        await form.answer(0, new Error('no answer'));

        assert.ok(within(drawer().getByRole('alert')).getByText(t('editor.icons.failed')));
        fireEvent.click(drawer().getByRole('button', { name: 'Try again' }));
        await form.answer(1, answerOf(['gift']));

        assert.deepEqual(form.asked[1], form.asked[0]);
        assert.deepEqual(shown(), ['house', 'gift']);
    });

    it('adds the next icons after those shown and goes on to the first of them', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        await form.answer(0, answerOf(['anchor', 'gift'], 3));
        const more = drawer().getByRole('button', { name: t('editor.icons.more') });
        more.focus();
        fireEvent.click(more);
        await form.answer(1, answerOf(['star'], 3));

        assert.equal(form.asked[1]?.from, 2);
        assert.deepEqual(shown(), ['house', 'anchor', 'gift', 'star']);
        await waitFor(() => assert.ok(document.activeElement === option('star')));
        assert.ok(drawer().queryByRole('button', { name: t('editor.icons.more') }) === null);
    });

    it('is one stop of the Tab key, moved through with the arrows', async () => {
        const form = drawn(HOUSE);
        fireEvent.click(allIcons());
        await form.answer(0, answerOf(['anchor', 'gift']));
        const stops = (): (string | null)[] => drawer().getAllByRole('option')
            .filter((one) => one.tabIndex === 0).map((one) => one.getAttribute('aria-label'));

        assert.deepEqual(stops(), ['house']);
        option('house').focus();
        fireEvent.keyDown(option('house'), { key: 'ArrowRight' });

        await waitFor(() => assert.deepEqual(stops(), ['anchor']));
        assert.ok(document.activeElement === option('anchor'));
    });

    it('is not offered where the shop’s icons cannot be asked for', () => {
        drawn(HOUSE, false);

        assert.ok(screen.queryByRole('button', { name: t('editor.partDesign.allIcons') }) === null);
        assert.ok(screen.getByRole('button', { name: 'star' }), 'the menu’s own are');
    });
});
