import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { threeItems } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'a row’s menu holds the same offers wherever the row stands: an offer this part cannot take is drawn, said to be unavailable and walked past by the keys, and the offer that asks which kind to add opens what may be added for that very part',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow row menu', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow row menu');

        await editor.openRowMenu('i_alpha');
        const onTheFirst = await editor.rowMenu.getByRole('menuitem').allInnerTexts();

        await expect(editor.offer('Move up'), 'the first row still offers moving up').toBeVisible();
        await expect(editor.offer('Move up'), 'and says nobody can take it').toBeDisabled();
        await expect(editor.offer('Move down')).toBeEnabled();
        await expect(editor.offer('Move down'), 'the keyboard opens on the first enabled offer').toBeFocused();

        await editor.page.keyboard.press('Home');

        await expect(editor.offer('Move down'), 'Home skips the disabled offer').toBeFocused();

        await editor.page.keyboard.press('ArrowUp');

        await expect(editor.offer('Delete'), 'walking back wraps to the last offer').toBeFocused();

        await editor.page.keyboard.press('Escape');
        await editor.openRowMenu('i_gamma');

        expect(
            await editor.rowMenu.getByRole('menuitem').allInnerTexts(),
            'the last row of the bar is offered the same things, in the same order',
        ).toEqual(onTheFirst);
        await expect(editor.offer('Move up'), 'and may take the one the first row may not').toBeEnabled();
        await expect(editor.offer('Move down'), 'while the one it cannot take is the other end’s').toBeDisabled();

        await editor.page.keyboard.press('Escape');
        await editor.expand('i_beta');
        await editor.takeOffer('c_beta', 'Add a block');

        await expect(editor.paneTitle, 'the adding opens for the part whose row asked for it').toHaveText('Add a block');
        await expect(editor.paneTrail).toHaveText('Beta › column 1');
        await expect(editor.tree, 'in the column, in place of the menu').toHaveCount(0);
    },
);

test(
    'a row’s menu moves its part up and down, duplicates it and takes it out, the draft the engine holds afterwards is what the menu did, and taking the last item out leaves an empty bar',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        test.setTimeout(240_000);
        const menu = await shop.makeMenu({ name: 'Admin flow row edits', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow row edits');

        await editor.takeOffer('i_alpha', 'Move down');

        expect(await editor.barNames(), 'the part moves down among its neighbours').toEqual(['Beta', 'Alpha', 'Gamma']);

        await editor.takeOffer('i_alpha', 'Move up');

        expect(await editor.barNames(), 'and up again').toEqual(['Alpha', 'Beta', 'Gamma']);

        const copy = await editor.idAdded(async () => editor.takeOffer('i_gamma', 'Duplicate'));

        expect(await editor.barNames(), 'duplicating puts a copy of the part beside it, named as one').toEqual(['Alpha', 'Beta', 'Gamma', 'Gamma (copy)']);
        await expect.poll(async () => (await shop.draftOf(menu.id)).kids.map(part => part['id']), {
            message: 'the draft the engine holds is what the menu did, the copy under an identifier of its own',
        }).toEqual(['i_alpha', 'i_beta', 'i_gamma', copy]);

        await editor.takeOffer(copy, 'Delete');
        await editor.takeOffer('i_gamma', 'Delete');
        await editor.takeOffer('i_beta', 'Delete');
        await editor.takeOffer('i_alpha', 'Delete');

        await expect(editor.page.getByText('The bar has no items yet.'), 'taking the last item out leaves an empty bar').toBeVisible();
        await expect.poll(async () => (await shop.draftOf(menu.id)).kids, {
            message: 'and the draft the engine holds is empty',
        }).toEqual([]);
    },
);
