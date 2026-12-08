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
        const rows = editor.form.locator('.mega-menu-group__row');
        const printed = editor.printed('b_groups').locator('.mm__link');

        await editor.choose('b_groups');

        await expect(rows, 'the screen lists the four subcategories the catalogue gives').toHaveCount(4);
        await expect(rows.filter({ hasText: 'Admin flow Empty' }), 'the one with nothing to buy says it is left out, and why').toContainText(
            'Left out: nothing can be bought in it.',
        );
        await expect(editor.form.locator('.mega-menu-group__summary')).toHaveText('The menu leaves 1 of them out.');
        await editor.previewReady();
        await expect(printed, 'the preview prints the three').toHaveText(['Admin flow Tops', 'Admin flow Pants', 'Admin flow Coats']);

        // Leaving one out takes it from the preview, and the group goes on following the catalogue for the rest.
        await rows.filter({ hasText: pants?.name ?? '' }).getByRole('button', { name: 'Leave out' }).click();

        await expect(rows.filter({ hasText: pants?.name ?? '' })).toContainText('Left out: you left it out of this group.');
        await expect(editor.form.locator('.mega-menu-group__summary')).toHaveText('The menu leaves 2 of them out.');
        await editor.expectSaved();
        await expect(printed, 'the preview no longer prints it').toHaveText(['Admin flow Tops', 'Admin flow Coats']);

        // A title of its own is printed in the place of the catalogue's name, for that subcategory alone.
        const entry = editor.form.locator('.mega-menu-editor__record--new');

        // The entry is applied the moment its category is whole, so its title is typed first.
        await entry.getByLabel('Title', { exact: true }).fill('Admin flow Renamed tops');
        await entry.getByLabel('Category', { exact: true }).selectOption({ label: 'A category' });
        await entry.getByLabel('The category', { exact: true }).fill(String(tops?.id ?? 0));
        await editor.expectSaved();
        await expect(printed, 'the rest keep the catalogue’s names').toHaveText(['Admin flow Renamed tops', 'Admin flow Coats']);
    },
);
