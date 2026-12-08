import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { threeItems } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'dragging the third item of the bar above the first puts it first in the tree, the autosave keeps it in the draft, and a reload and the preview show it first',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow reorder', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow reorder');

        await editor.drag('i_gamma', { parentId: null, index: 0 });

        expect(await editor.barNames(), 'the tree shows the dragged item first at once').toEqual(['Gamma', 'Alpha', 'Beta']);
        await expect(editor.previewNotes, 'until the save lands the preview says it is behind').toContainText(
            'The preview is a moment behind your changes.',
        );
        await editor.expectSaved();
        const kept = await shop.draftOf(menu.id);

        expect(kept.kids.map(part => part['id']), 'the draft the engine holds has the new order').toEqual(['i_gamma', 'i_alpha', 'i_beta']);

        await editor.previewReady();
        await expect(editor.preview.locator('.mm__bar > .mm__item > .mm__link'), 'once saved, the preview draws it first').toHaveText([
            'Gamma',
            'Alpha',
            'Beta',
        ]);
        await expect(editor.previewNotes, 'and no longer says it is behind').toHaveCount(0);

        await menusPage.page.reload();
        await editor.expectLoaded();
        expect(await editor.barNames(), 'a reload reads the saved draft: Gamma is still first').toEqual(['Gamma', 'Alpha', 'Beta']);
    },
);
