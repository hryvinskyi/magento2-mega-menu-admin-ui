import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { plainItem } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'a category group lists what the catalogue gives and says which subcategory is left out and why; leaving one out takes it from the preview, and a title of its own is printed in its place',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop, catalogue }) => {
        test.setTimeout(240_000);
        const women = await catalogue.makeGroup({
            name: 'Admin flow Women',
            children: [
                { name: 'Admin flow Tops', buyable: true },
                { name: 'Admin flow Pants', buyable: true },
                { name: 'Admin flow Coats', buyable: true },
                { name: 'Admin flow Empty', buyable: false },
            ],
        });
        const [tops, pants] = women.children;
        const menu = await shop.makeMenu({ name: 'Admin flow group', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, {
            v: 1,
            kids: [{
                ...plainItem('i_shop', 'Shop', '/shop'),
                sub: 'mega',
                kids: [{ id: 'c_shop', k: 'col', w: 6, kids: [{ id: 'b_groups', k: 'cats', root: { k: 'cat', id: women.parent.id }, hideEmpty: true }] }],
            }],
        });
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow group');
        const rows = editor.form.locator('.mega-menu-group .mega-menu-list__item');
        const printed = editor.printed('b_groups').locator('.mm__link');

        await editor.choose('b_groups');

        await expect(rows, 'the screen lists the four subcategories the catalogue gives').toHaveCount(4);
        await expect(rows.filter({ hasText: 'Admin flow Empty' }), 'the one with nothing to buy says it is left out, and why').toContainText(
            'Left out: nothing can be bought in it.',
        );
        await expect(editor.form.locator('.mega-menu-group__summary')).toHaveText('The menu leaves 1 of them out.');

        // Each subcategory stands on a row of its own: the words of one never run into the row under it.
        const laidOut = await rows.evaluateAll(items => items.map(item => {
            const box = item.getBoundingClientRect();
            const title = item.querySelector('.mega-menu-list__title')?.getBoundingClientRect() ?? null;
            const words = Array.from(item.querySelectorAll('.mega-menu-list__main, .mega-menu-list__title, .mega-menu-list__meta'))
                .map(one => one.getBoundingClientRect().bottom);

            return { top: box.top, bottom: box.bottom, named: title !== null, lowest: Math.max(box.top, ...words) };
        }));

        for (const [at, row] of laidOut.entries()) {
            const under = laidOut[at + 1];

            expect(row.named, `row ${String(at + 1)} says which subcategory it is about`).toBe(true);
            if (under !== undefined) {
                expect(row.bottom, `row ${String(at + 1)} ends before the row under it starts`).toBeLessThanOrEqual(under.top + 1);
                expect(row.lowest, `and none of its words reach into that row`).toBeLessThanOrEqual(under.top + 1);
            }
        }
        await editor.previewReady();
        await expect(printed, 'the preview prints the three').toHaveText(['Admin flow Tops', 'Admin flow Pants', 'Admin flow Coats']);

        // Leaving one out takes it from the preview, and the group goes on following the catalogue for the rest.
        await rows.filter({ hasText: pants?.name ?? '' }).getByRole('button', { name: 'Leave out' }).click();

        await expect(rows.filter({ hasText: pants?.name ?? '' })).toContainText('Left out: you left it out of this group.');
        await expect(editor.form.locator('.mega-menu-group__summary')).toHaveText('The menu leaves 2 of them out.');
        await editor.expectSaved();
        await expect(printed, 'the preview no longer prints it').toHaveText(['Admin flow Tops', 'Admin flow Coats']);

        // A title of its own is printed in the place of the catalogue's name, for that subcategory alone.
        await editor.form.getByRole('button', { name: 'Add an entry' }).click();
        const entry = editor.form.locator('.mega-menu-entry--new');

        // The entry is applied the moment its category is whole, so its title is typed first.
        await entry.getByLabel('Title', { exact: true }).fill('Admin flow Renamed tops');
        await entry.getByLabel('Category', { exact: true }).selectOption({ label: 'A category' });
        await entry.getByLabel('The category', { exact: true }).fill(String(tops?.id ?? 0));
        await editor.expectSaved();
        await expect(printed, 'the rest keep the catalogue’s names').toHaveText(['Admin flow Renamed tops', 'Admin flow Coats']);
    },
);
