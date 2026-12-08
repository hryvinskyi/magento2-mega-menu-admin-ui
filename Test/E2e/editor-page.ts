import { expect } from '@hryvinskyi/magento2-e2e';
import type { Locator, Page } from '@hryvinskyi/magento2-e2e';
import { exactly } from './menus-admin-page';
import type { MenusAdminPage } from './menus-admin-page';

/** The storefront's page inside the preview's frame. */
export type PreviewFrame = ReturnType<Page['frameLocator']>;

/** A place a part can be put down in: the part that holds it (none for the bar) and the place among its siblings. */
export interface SlotAt {
    readonly parentId: string | null;
    readonly index: number;
}

/** Where a part is on the screen and whether a press in its middle reaches it rather than whatever covers it there. */
export interface Reach {
    readonly box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
    readonly reached: boolean;
}

/** What a scrolled-to edge may be off by: a window scrolls in whole pixels and a row stands at a fraction of one. */
const SUBPIXEL = 1;

/** The kinds of block a column holds, as the form's list words them. */
export const BLOCK_KINDS = {
    categories: 'Subcategories of a category',
    links: 'Links',
    banner: 'A banner',
    page: 'A CMS block',
    filter: 'Filter links',
    products: 'Products',
} as const;

/** The editor of one menu: its tree, the selected part's form, the preview and what the screen says about saving. */
export class EditorPage {
    readonly page: Page;

    constructor(page: Page) {
        this.page = page;
    }

    /** Opens the editor the way a person does: the Menus page, then a press on the menu's row. */
    static async openFromRow(menusPage: MenusAdminPage, name: string): Promise<EditorPage> {
        await menusPage.openFromMenu();

        return EditorPage.pressRow(menusPage, name);
    }

    /** Presses the row of a menu on the Menus page that is open, and answers the editor it opens. */
    static async pressRow(menusPage: MenusAdminPage, name: string): Promise<EditorPage> {
        await menusPage.row(name).locator('.mega-menu-menus__meta').click();
        const editor = new EditorPage(menusPage.page);

        await menusPage.page.waitForURL(/\/hryvinskyi_mega_menu\/editor\/index\//);
        await editor.expectLoaded();

        return editor;
    }

    /** Waits until the draft is read and the tree is drawn. */
    async expectLoaded(): Promise<void> {
        await expect(this.tree).toBeVisible();
    }

    /** The tree of the menu: its bar and everything that stands under it. */
    get tree(): Locator {
        return this.page.getByRole('tree', { name: 'The parts of the menu' });
    }

    /** What the screen says about the saving, above its regions. */
    get strips(): Locator {
        return this.page.locator('.mega-menu-editor__strips');
    }

    /** What the preview region says about how it stands beside the screen. */
    get previewNotes(): Locator {
        return this.page.locator('.mega-menu-editor__preview-notes');
    }

    /** The form of the selected part, with the lists of what it holds. */
    get form(): Locator {
        return this.page.locator('.mega-menu-editor__form');
    }

    /** The button that opens the drawer things are added with. */
    get addButton(): Locator {
        return this.page.getByRole('button', { name: 'Add to the menu', exact: true });
    }

    /** The row of a part, by the identifier the draft gives it. */
    row(partId: string): Locator {
        return this.tree.locator(`[data-part-id="${partId}"]`);
    }

    /** The row of the part called `name`; a title, else the name of its kind. */
    rowNamed(name: string): Locator {
        return this.tree.getByRole('treeitem').filter({
            has: this.page.locator('.mega-menu-tree__name').filter({ hasText: exactly(name) }),
        });
    }

    /** The names of the parts that stand in the bar, in their order. */
    async barNames(): Promise<string[]> {
        return this.tree.locator('[role="treeitem"][aria-level="1"] .mega-menu-tree__name').allInnerTexts();
    }

    /** The identifiers of the parts of the tree, in the order the tree draws them. */
    async partIds(): Promise<string[]> {
        return this.tree.locator('[role="treeitem"]').evaluateAll(rows => rows.map(row => row.getAttribute('data-part-id') ?? ''));
    }

    /** The identifier of the row called `name`. */
    async idOf(name: string): Promise<string> {
        const id = await this.rowNamed(name).getAttribute('data-part-id');

        if (id === null) {
            throw new Error(`The tree has no part called ${name}.`);
        }

        return id;
    }

    /**
     * Adds a block of the kind to the column or the list that holds it, by the select under its blocks, and answers the
     * identifier the new block has; the block is the one chosen afterwards, so its form is on the screen.
     */
    async addBlock(holderId: string, kind: string): Promise<string> {
        await this.choose(holderId);
        const before = await this.partIds();

        await this.form.getByLabel('Add a block').selectOption({ label: kind });
        await expect.poll(async () => (await this.partIds()).length, 'the block stands in the tree').toBe(before.length + 1);
        const added = (await this.partIds()).find(id => !before.includes(id));

        if (added === undefined) {
            throw new Error(`A ${kind} block was added and the tree holds no new part.`);
        }
        await this.choose(added);

        return added;
    }

    /** Chooses a part by pressing its row. */
    async choose(partId: string): Promise<void> {
        await this.row(partId).click();
        await expect(this.row(partId)).toHaveAttribute('aria-selected', 'true');
    }

    /** Waits until the autosave has kept what was changed, and the screen says so. */
    async expectSaved(): Promise<void> {
        await expect(this.strips).toContainText(/^Saved at /, { timeout: 15_000 });
    }

    /**
     * Drags a part to a place with the mouse, as a person does: a press on the row, a few moves until the places are
     * drawn, a move over the one asked for, a release. The row and the place are scrolled into the window first, since
     * a press outside it reaches the page and nothing else.
     */
    async drag(partId: string, to: SlotAt): Promise<void> {
        const source = this.row(partId);

        await source.scrollIntoViewIfNeeded();
        const from = await source.boundingBox();

        if (from === null) {
            throw new Error(`The row of ${partId} is not drawn.`);
        }
        const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };

        await this.page.mouse.move(start.x, start.y);
        await this.page.mouse.down();
        await this.page.mouse.move(start.x + 6, start.y - 6, { steps: 4 });
        const slot = this.slot(to);

        await slot.waitFor({ state: 'attached' });
        await slot.scrollIntoViewIfNeeded();
        const over = await slot.boundingBox();

        if (over === null) {
            throw new Error('The place to put the part down in is not drawn.');
        }
        await this.page.mouse.move(over.x + over.width / 2, over.y + over.height / 2, { steps: 12 });
        await this.page.mouse.up();
    }

    /** A place a part can be put down in, drawn while a part is carried. */
    slot(at: SlotAt): Locator {
        return this.tree.locator(
            `.mega-menu-tree__slot[data-slot-parent="${at.parentId ?? ''}"][data-slot-index="${String(at.index)}"]`,
        );
    }

    /** The drawer things are added with. */
    get drawer(): Locator {
        return this.page.getByRole('dialog', { name: 'Add to the menu' });
    }

    /** Opens the drawer, and looks for what the shop has under `words`. */
    async search(words: string): Promise<void> {
        await this.addButton.click();
        await this.drawer.getByRole('searchbox', { name: 'Search' }).fill(words);
    }

    /** The result of the drawer's search that is about `name`. */
    result(name: string): Locator {
        return this.drawer.locator('.mega-menu-editor__add-result').filter({
            has: this.page.locator('.mega-menu-editor__add-name').filter({ hasText: exactly(name) }),
        });
    }

    /** Closes the drawer. */
    async closeDrawer(): Promise<void> {
        await this.drawer.getByRole('button', { name: 'Close', exact: true }).last().click();
        await expect(this.drawer).toBeHidden();
    }

    /** The storefront inside the preview. */
    get preview(): PreviewFrame {
        return this.page.frameLocator('iframe.mega-menu-editor__frame');
    }

    /** The frame the preview is drawn in. */
    get frame(): Locator {
        return this.page.locator('iframe.mega-menu-editor__frame');
    }

    /** Waits until the preview shows the menu. */
    async previewReady(): Promise<void> {
        await expect(this.preview.locator('nav.mm')).toBeAttached({ timeout: 20_000 });
    }

    /**
     * Turns the consent banner of the storefront inside the frame away: it asks a first visitor for a decision and
     * stands over the menu until one is made. The frame reloads after a save, so a press that finds the page gone is
     * made again on the page that took its place.
     */
    async turnConsentAway(): Promise<void> {
        await this.previewReady();
        const reject = this.preview.getByRole('button', { name: 'Reject all' });

        await expect(async () => {
            if (await reject.isVisible()) {
                await reject.click({ timeout: 2_000 });
            }
            await expect(reject).toBeHidden({ timeout: 2_000 });
        }).toPass({ timeout: 15_000 });
    }

    /** The part of the menu the preview prints for a part of the tree. */
    printed(partId: string): Locator {
        return this.preview.locator(`[data-mm-part="${partId}"]`);
    }

    /** Where a locator's element is, and whether a press in its middle reaches it. */
    async reach(target: Locator): Promise<Reach> {
        return target.evaluate(element => {
            const box = element.getBoundingClientRect();
            const middle = element.ownerDocument.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);

            return {
                box: { x: box.x, y: box.y, width: box.width, height: box.height },
                reached: middle !== null && (middle === element || element.contains(middle)),
            };
        });
    }

    /**
     * Proves a control is whole inside the window as it stands, and that a press in its middle reaches it: nothing clips,
     * covers or has scrolled it away. Nothing here scrolls, so what a screen brings into view by itself is what is measured.
     */
    async expectInView(target: Locator, what: string): Promise<void> {
        const view = this.page.viewportSize();
        const { box, reached } = await this.reach(target);

        expect(box.width > 0 && box.height > 0, `${what} is drawn`).toBe(true);
        expect(
            view !== null
                && box.x >= -SUBPIXEL && box.x + box.width <= view.width + SUBPIXEL
                && box.y >= -SUBPIXEL && box.y + box.height <= view.height + SUBPIXEL,
            `${what} stands whole inside the window`,
        ).toBe(true);
        expect(reached, `a press in the middle of ${what} reaches it`).toBe(true);
    }

    /** The same as {@link expectInView}, once the control is scrolled to: for a control the screen does not bring into view itself. */
    async expectReached(target: Locator, what: string): Promise<void> {
        await target.scrollIntoViewIfNeeded();
        await this.expectInView(target, what);
    }
}
