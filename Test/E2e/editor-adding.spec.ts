import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { plainItem } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'adding a category from search opens its settings, appends it to the saved bar and updates its preview link',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop, catalogue }) => {
        const category = await catalogue.makeCategory('Admin flow Findable');
        const menu = await shop.makeMenu({ name: 'Admin flow adding', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, { v: 1, kids: [plainItem('i_alpha', 'Alpha', '/alpha'), plainItem('i_gamma', 'Gamma', '/gamma')] });
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow adding');

        await editor.search('Findable');
        await editor.expectReached(editor.adding.getByRole('searchbox', { name: 'Find a category or a page' }), 'the pane’s search box');
        await expect(editor.result(category.name)).toBeVisible();
        await editor.expectReached(editor.result(category.name), 'the row that adds it');
        await editor.previewReady();
        await expect(editor.updating).toBeEmpty();
        await editor.result(category.name).click();

        await expect(editor.updating).toHaveText('Updating the preview…');
        await expect(editor.tree, 'one press adds it and opens its settings in place of the tree').toHaveCount(0);
        await expect(editor.paneTitle).toHaveText(category.name);
        await editor.showTree();
        expect(await editor.barNames(), 'it stands last in the bar, called by the category').toEqual(['Alpha', 'Gamma', category.name]);
        await editor.expectSaved();
        const kept = await shop.draftOf(menu.id);

        expect(kept.kids.at(-1)?.['link'], 'the item the draft holds leads to the category').toEqual({ k: 'cat', id: category.id });

        await expect(
            editor.preview.locator('.mm__bar > .mm__item > .mm__link'),
            'the preview prints the category last, as a link to its page',
        ).toHaveText(['Alpha', 'Gamma', category.name]);
        await expect(editor.preview.getByRole('link', { name: category.name })).toHaveAttribute('href', /admin-flow-findable\.html$/);
        await expect(editor.updating).toBeEmpty();
        await expect(editor.previewNotes).toBeEmpty();
    },
);
