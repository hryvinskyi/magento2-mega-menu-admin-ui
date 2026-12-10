import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'a category group is moved to the end of another column of its panel, and then turned into links of its own: the draft keeps one link for each subcategory it printed, in the column it was moved to, and the preview prints them',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop, catalogue }) => {
        test.setTimeout(240_000);
        const women = await catalogue.makeGroup({
            name: 'Admin flow Women',
            children: [
                { name: 'Admin flow Tops', buyable: true },
                { name: 'Admin flow Pants', buyable: true },
                { name: 'Admin flow Empty', buyable: false },
            ],
        });
        const [tops, pants] = women.children;
        const menu = await shop.makeMenu({ name: 'Admin flow group links', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, {
            v: 1,
            kids: [{
                id: 'i_shop',
                k: 'item',
                t: { '*': 'Shop' },
                link: { k: 'url', u: '/shop' },
                sub: 'mega',
                kids: [
                    { id: 'c_one', k: 'col', w: 6, kids: [{ id: 'b_groups', k: 'cats', root: { k: 'cat', id: women.parent.id }, hideEmpty: true }] },
                    { id: 'c_two', k: 'col', w: 6, kids: [] },
                ],
            }],
        });
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow group links');

        await editor.choose('b_groups');
        await editor.form.getByLabel('Move to the end of').selectOption({ label: 'Column 2' });

        expect(await editor.treeIds(), 'the block stands in the second column now').toEqual(['i_shop', 'c_one', 'c_two', 'b_groups']);
        await editor.expectSaved();

        // Reading the tree showed the menu again, so the group's own screen is opened for what comes next.
        await editor.choose('b_groups');
        await editor.form.getByRole('button', { name: 'Turn into links of my own' }).click();
        await expect(editor.form.getByText(/— 2 of them — become links of their own/)).toBeVisible();
        await editor.form.getByRole('button', { name: 'Turn into links', exact: true }).click();

        // What takes the group's place keeps its identifier, so the pane stays open and says what it now is.
        await expect(editor.paneKind, 'a block of links stands where the group stood').toHaveText('Links');

        await editor.showTree();
        await expect(editor.tree.getByRole('treeitem').filter({ hasText: 'Links' })).toHaveCount(1);
        await expect.poll(
            async () => (await shop.draftOf(menu.id)).kids[0]?.['kids'],
            { message: 'the draft keeps a block of links where the group stood, one link for each subcategory it printed' },
        ).toEqual([
            expect.objectContaining({ id: 'c_one', k: 'col' }),
            expect.objectContaining({ id: 'c_two', k: 'col', kids: [
                expect.objectContaining({
                    k: 'links',
                    kids: [
                        expect.objectContaining({ k: 'link', link: { k: 'cat', id: tops?.id } }),
                        expect.objectContaining({ k: 'link', link: { k: 'cat', id: pants?.id } }),
                    ],
                }),
            ] }),
        ]);
        const links = (await shop.draftOf(menu.id)).kids[0]?.['kids'];
        const blockId = (links as { kids: { id: string }[] }[])[1]?.kids[0]?.id ?? '';

        await editor.previewReady();
        await expect(editor.printed(blockId).locator('a'), 'the preview prints the links under the names the shop gives the categories').toHaveText([
            'Admin flow Tops',
            'Admin flow Pants',
        ]);
    },
);
