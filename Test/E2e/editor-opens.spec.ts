import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { threeItems } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'a press on a menu’s row opens its editor, with the menu’s bar in the tree and the same bar drawn in the preview',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow editor', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());

        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow editor');

        expect(menusPage.page.url(), 'the editor is the menu’s own').toContain(`id=${String(menu.id)}`);
        await expect(editor.column.getByText('3 in the bar. 0 take their name from the catalogue.')).toBeVisible();
        expect(await editor.barNames(), 'the bar of the draft is in the tree, in its order').toEqual(['Alpha', 'Beta', 'Gamma']);

        await editor.previewReady();
        await expect(
            editor.preview.locator('.mm__bar > .mm__item > .mm__link'),
            'the preview draws the same bar',
        ).toHaveText(['Alpha', 'Beta', 'Gamma']);
    },
);
