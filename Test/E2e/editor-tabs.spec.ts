import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { plainItem } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'an item’s submenu is changed to tabs over a category: the item gets a column in the tree, and the preview prints one tab for each subcategory that has something to buy',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop, catalogue }) => {
        const women = await catalogue.makeGroup({
            name: 'Admin flow Women',
            children: [
                { name: 'Admin flow Tops', buyable: true },
                { name: 'Admin flow Pants', buyable: true },
                { name: 'Admin flow Coats', buyable: true },
                { name: 'Admin flow Empty', buyable: false },
            ],
        });
        const menu = await shop.makeMenu({ name: 'Admin flow tabs', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, { v: 1, kids: [plainItem('i_women', 'Women', '/women')] });
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow tabs');

        await editor.choose('i_women');
        await editor.form.getByLabel('Opens', { exact: true }).selectOption({ label: 'A tab per subcategory' });
        await expect(
            editor.form.getByText('To open A tab per subcategory, fill in what it needs first. Nothing changes until then.'),
            'tabs without the category they come from change nothing',
        ).toBeVisible();
        await editor.form.getByLabel('Categories the tabs come from').selectOption({ label: 'A category' });
        await editor.form.getByLabel('The category', { exact: true }).fill(String(women.parent.id));

        await editor.showTree();
        await expect(editor.row('i_women').locator('~ [role="treeitem"][aria-level="2"]').first(), 'the item holds a column in the tree').toBeVisible();
        await editor.expectSaved();
        const kept = await shop.draftOf(menu.id);

        expect(kept.kids[0]?.['src'], 'the draft names the category the tabs come from').toEqual({ k: 'cat', id: women.parent.id });

        await editor.previewReady();
        const tabs = editor.preview.locator('[data-mm-part="i_women"] .mm__tab');

        await expect(tabs, 'one tab for each subcategory with something to buy').toHaveCount(3);
        const names = (await tabs.evaluateAll(all => all.map(tab => (tab.firstChild?.textContent ?? '').trim()))).sort();

        expect(names, 'the subcategory with nothing to buy has none').toEqual(['Admin flow Coats', 'Admin flow Pants', 'Admin flow Tops']);
    },
);
