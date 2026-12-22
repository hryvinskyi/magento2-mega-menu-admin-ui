import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import type { Locator } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { threeItems } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

/** The width the design gives the column the menu stands in. */
const COLUMN_PX = 372;

/** What a measured box may be off by: a page lays out at fractions of a pixel. */
const SUBPIXEL = 1;

/** A window the whole screen is read in, which is the width the design draws the two columns at. */
const WIDE = { width: 1280, height: 900 } as const;

/** A window too narrow for the two columns to stand side by side. */
const NARROW = { width: 900, height: 900 } as const;

/** Where something is on the page. */
interface Box {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** The box of the one element a locator matches. */
async function boxOf(target: Locator, what: string): Promise<Box> {
    const box = await target.boundingBox();

    if (box === null) {
        throw new Error(`${what} is not drawn.`);
    }

    return box;
}

/** How wide something is drawn, to the nearest pixel; nothing at all for something not drawn. */
const widthOf = async (target: Locator): Promise<number> => Math.round((await target.boundingBox())?.width ?? 0);

/** The glyph each row of the tree draws, by the identifier of its part: the shape itself, as the row prints it. */
async function glyphsOf(editor: EditorPage): Promise<Record<string, string>> {
    return editor.tree.locator('[role="treeitem"]').evaluateAll(rows => Object.fromEntries(rows.map(row => [
        row.getAttribute('data-part-id') ?? '',
        row.querySelector('.mega-menu-tree__glyph path')?.getAttribute('d') ?? '',
    ])));
}

test(
    'the editor stands in two columns on a page 1280 px wide — a 372 px column for the menu and the preview taking the rest — and one above the other on a page 900 px wide, the preview last',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow screen', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow screen');

        await menusPage.page.setViewportSize({ ...WIDE });
        await expect.poll(async () => widthOf(editor.column), {
            message: 'the menu’s column is as wide as the design draws it',
        }).toBe(COLUMN_PX);
        const column = await boxOf(editor.column, 'the menu’s column');
        const preview = await boxOf(editor.page.locator('.mega-menu-editor__preview'), 'the preview');

        expect(preview.x, 'the preview starts where the menu’s column ends').toBeGreaterThanOrEqual(column.x + column.width);
        expect(Math.abs(preview.y - column.y), 'the two stand side by side, with one top edge').toBeLessThanOrEqual(SUBPIXEL);
        expect(preview.width, 'the preview takes the rest of the page').toBeGreaterThan(COLUMN_PX);

        await menusPage.page.setViewportSize({ ...NARROW });
        await expect.poll(async () => widthOf(editor.column), {
            message: 'on a narrow page the menu’s column takes the whole width',
        }).toBeGreaterThan(COLUMN_PX);
        const narrowColumn = await boxOf(editor.column, 'the menu’s column');
        const narrowPreview = await boxOf(editor.page.locator('.mega-menu-editor__preview'), 'the preview');

        expect(Math.abs(narrowPreview.x - narrowColumn.x), 'they stand under each other, on one left edge').toBeLessThanOrEqual(SUBPIXEL);
        expect(narrowPreview.y, 'and the preview is the last of the two').toBeGreaterThanOrEqual(narrowColumn.y + narrowColumn.height);
    },
);

test(
    'a part chosen in the tree opens its settings in place of the tree, under a head carrying the way back, the path to the part and its kind; the way back shows the tree again with the keyboard on the row that was open, and what may be added opens the same way — in the column, never over the page',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow panes', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow panes');

        await editor.expand('i_beta', 'c_beta');
        await editor.choose('b_help');

        await expect(editor.tree, 'the settings take the tree’s place rather than stand beside it').toHaveCount(0);
        await expect(editor.paneTrail, 'the head says what the part stands in').toHaveText('Bar › Beta › column 1');
        await expect(editor.paneTitle).toHaveText('Help');
        await expect(editor.paneKind).toHaveText('Links');
        await expect(editor.back).toBeVisible();
        const column = await boxOf(editor.column, 'the menu’s column');
        const head = await boxOf(editor.paneHead, 'the head of the pane');

        expect(
            head.x >= column.x - SUBPIXEL && head.x + head.width <= column.x + column.width + SUBPIXEL,
            'the pane stands inside the menu’s column',
        ).toBe(true);

        await editor.back.click();

        await expect(editor.tree, 'the way back shows the menu again').toBeVisible();
        await expect(editor.row('b_help'), 'with the keyboard on the row the pane was opened on').toBeFocused();

        await editor.addButton.click();

        await expect(editor.tree, 'what may be added takes the tree’s place too').toHaveCount(0);
        await expect(editor.paneTitle).toHaveText('Add to the bar');
        expect(
            await editor.adding.evaluate(pane => ({
                inColumn: pane.closest('.mega-menu-editor__column') !== null,
                inDialog: pane.closest('[role="dialog"]') !== null,
            })),
            'what may be added stands inside the menu’s column and over nothing: it is no dialog',
        ).toEqual({ inColumn: true, inDialog: false });

        await editor.back.click();

        await expect(editor.tree).toBeVisible();
        await expect(editor.addButton, 'the way back leaves the keyboard on the control that opened it').toBeFocused();
    },
);

test(
    'a part whose kind describes fields in more than one group shows a heading for each, in the order the kind gives them',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow groups', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow groups');

        await editor.choose('i_alpha');

        await expect(
            editor.form.locator('.mega-menu-form__heading'),
            'an item’s fields stand in the groups its kind names, in its own order',
        ).toHaveText(['Title and link', 'Submenu', 'Emphasis', 'Display', 'Submenu', 'Design']);
    },
);

test(
    'tree glyphs distinguish destinations and block kinds, and a panel collapses and expands its children',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow rows', place: 'header', seed: 'empty', live: false });
        const draft = threeItems();
        await shop.setDraft(menu.id, {
            ...draft,
            kids: draft.kids.map(part => part['id'] === 'i_beta' ? { ...part, link: { k: 'none' } } : part),
        });
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow rows');

        await editor.expand('i_beta', 'c_beta', 'b_help');
        const glyphs = await glyphsOf(editor);

        expect(Object.keys(glyphs).sort(), 'the tree draws a row for every part of the draft').toEqual(
            ['b_help', 'c_beta', 'i_alpha', 'i_beta', 'i_gamma', 'l_contact'],
        );
        expect(
            Object.entries(glyphs).filter(([, glyph]) => glyph === '').map(([id]) => id),
            'every row draws a glyph',
        ).toEqual([]);
        expect(glyphs['i_alpha'], 'two items leading to addresses use the same glyph').toBe(glyphs['i_gamma']);
        expect(glyphs['i_alpha'], 'an address uses the link glyph').toBe(glyphs['l_contact']);
        expect(
            new Set([glyphs['i_beta'], glyphs['c_beta'], glyphs['b_help'], glyphs['l_contact']]).size,
            'a panel opener, a column, a block of links and a link each draw a glyph of their own',
        ).toBe(4);

        await editor.row('i_beta').getByRole('button', { name: 'Hide what is inside Beta' }).click();

        expect(await editor.partIds(), 'what the item holds is no longer drawn').toEqual(['i_alpha', 'i_beta', 'i_gamma']);

        await editor.row('i_beta').getByRole('button', { name: 'Show what is inside Beta' }).click();

        expect(await editor.partIds(), 'and is drawn again').toEqual(
            ['i_alpha', 'i_beta', 'c_beta', 'b_help', 'l_contact', 'i_gamma'],
        );
    },
);
