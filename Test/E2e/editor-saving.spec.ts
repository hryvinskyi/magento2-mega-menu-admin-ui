import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { plainItem, threeItems } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'a second admin’s save made while the editor is open refuses the editor’s next save: autosaving stops, the screen says so and offers to read the menu again, what was changed stays on the screen, and reading again shows their menu',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow stale', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow stale');

        // Someone else saves the same draft while this editor is open.
        await shop.setDraft(menu.id, { v: 1, kids: [plainItem('i_delta', 'Delta', '/delta')] });
        await editor.drag('i_gamma', { parentId: null, index: 0 });

        await expect(
            editor.strips,
            'the refused save is said in words, and reading the menu again is what is offered',
        ).toContainText('Someone else has saved this menu, so nothing you change here is saved any more.');
        await expect(editor.strips.getByRole('button', { name: 'Read the menu again' })).toBeVisible();
        expect(await editor.barNames(), 'what was changed is still on the screen').toEqual(['Gamma', 'Alpha', 'Beta']);
        await expect(editor.previewNotes, 'the preview says why it stays as it was').toContainText('someone else has saved this menu');
        expect((await shop.draftOf(menu.id)).kids.map(part => part['id']), 'the other admin’s menu is what the engine holds').toEqual(['i_delta']);

        await editor.strips.getByRole('button', { name: 'Read the menu again' }).click();

        await expect.poll(() => editor.barNames(), 'reading again shows the other admin’s menu').toEqual(['Delta']);
        await expect(editor.strips).toHaveCount(0);
    },
);
