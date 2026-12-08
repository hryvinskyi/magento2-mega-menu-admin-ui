import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { plainItem } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'a category of the shop is searched for in the drawer and added: it stands last in the bar and leads to the category, the draft keeps it, and the preview, a moment behind at first, prints its link',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop, catalogue }) => {
        const category = await catalogue.makeCategory('Admin flow Findable');
        const menu = await shop.makeMenu({ name: 'Admin flow adding', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, { v: 1, kids: [plainItem('i_alpha', 'Alpha', '/alpha'), plainItem('i_gamma', 'Gamma', '/gamma')] });
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow adding');

        await editor.search('Findable');
        await editor.expectReached(editor.drawer.getByRole('searchbox', { name: 'Search' }), 'the drawer’s search box');
        await expect(editor.result(category.name)).toBeVisible();
        await editor.expectReached(editor.result(category.name).getByRole('button', { name: 'Add as Item' }), 'the button that adds it as an item');
        await editor.result(category.name).getByRole('button', { name: 'Add as Item' }).click();

        await expect(editor.drawer).toContainText(`${category.name} was added to the menu.`);
        await editor.closeDrawer();
        // An item with no title of its own is called by its kind in the tree and by the category's name in the bar.
        expect(await editor.barNames(), 'it stands last in the bar').toEqual(['Alpha', 'Gamma', 'Item']);
        await expect(editor.previewNotes, 'the preview is behind until the save lands').toContainText(
            'The preview is a moment behind your changes.',
        );
        await editor.expectSaved();
        const kept = await shop.draftOf(menu.id);

        expect(kept.kids.at(-1)?.['link'], 'the item the draft holds leads to the category').toEqual({ k: 'cat', id: category.id });

        await editor.previewReady();
        await expect(
            editor.preview.locator('.mm__bar > .mm__item > .mm__link'),
            'once the save landed the preview prints the category, last, as a link to its page',
        ).toHaveText(['Alpha', 'Gamma', category.name]);
        await expect(editor.preview.getByRole('link', { name: category.name })).toHaveAttribute('href', /admin-flow-findable\.html$/);
        await expect(editor.previewNotes).toHaveCount(0);
    },
);
