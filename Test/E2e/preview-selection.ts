import type { Page } from '@hryvinskyi/magento2-e2e';

/** Exercise the two directions with a real frame and its own menu script. */
export async function previewSelection(page: Page): Promise<void> {
    const menu = page.frameLocator('iframe.mega-menu-editor__frame--shown');
    await menu.locator('nav[data-mm]').waitFor();
    await page.locator('[role="treeitem"][data-part-id="b_help"]').click();
    await menu.locator('[data-mm-part="i_beta"][data-mm-open] [data-mm-part="b_help"][data-mm-selected] [data-mm-label]')
        .waitFor({ state: 'visible', timeout: 5000 });
    await menu.locator('[data-mm-part="i_gamma"] > .mm__link').click();
    await page.locator('.mega-menu-inspector').getByRole('heading', { name: 'Gamma', exact: true }).waitFor();
}
