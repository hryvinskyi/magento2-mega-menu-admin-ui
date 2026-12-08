import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { threeItems } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'a press on a part of the menu in the preview chooses that part in the tree, and a submenu opened in the preview marks the item it belongs to',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow clicked', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow clicked');

        await editor.turnConsentAway();
        expect(await editor.page.locator('[role="treeitem"][aria-selected="true"]').count(), 'nothing is chosen to begin with').toBe(0);

        await editor.preview.getByRole('link', { name: 'Gamma', exact: true }).click();

        await expect(editor.row('i_gamma'), 'the part pressed in the preview is the one chosen in the tree').toHaveAttribute('aria-selected', 'true');
        await expect(editor.form.locator('.mega-menu-editor__kind')).toHaveText('Item');
        await expect(editor.form.getByLabel('Title', { exact: true }).first()).toHaveValue('Gamma');
        await expect(editor.frame, 'the frame stays on the menu: a press on a link chooses a part and leaves nowhere').toBeVisible();
        await editor.previewReady();
        await editor.expectInView(editor.row('i_gamma'), 'the row of the chosen part');

        await expect(editor.row('i_beta'), 'no submenu is open, so no row is marked as the one the preview shows').not.toHaveAttribute('aria-current', 'true');
        await editor.preview.getByRole('button', { name: 'Show Beta submenu' }).click();

        await expect(editor.row('i_beta'), 'the item whose submenu the preview shows is marked').toHaveAttribute('aria-current', 'true');
        await expect(editor.row('i_beta').getByLabel('Shown in the preview')).toBeVisible();
        await expect(editor.row('i_gamma'), 'and only that one').not.toHaveAttribute('aria-current', 'true');
    },
);
