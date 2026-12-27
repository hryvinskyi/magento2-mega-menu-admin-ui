/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** What a preview frame shows once it has loaded, told by the mark of the menu's own render. */
import { framedPages as pagesMarkedOff, type PreviewFrames } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';

/** The mark the storefront's render puts on its sentence that the mega menu is switched off. */
const SWITCHED_OFF = '[data-mm-preview="off"]';

export const framedPages: PreviewFrames = pagesMarkedOff(SWITCHED_OFF);
