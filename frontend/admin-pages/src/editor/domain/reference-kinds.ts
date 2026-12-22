/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The kinds of reference this screen names: the ones it draws something for, and the ones it
 * builds when a person adds a thing of their own. A kind of reference the shop adds is still read through the
 * descriptions; these are only the codes the screen has words and glyphs for.
 */

/** A category of this shop. */
export const CATEGORY_REFERENCE_KIND = 'cat';

/** A page of the shop's content. */
export const PAGE_REFERENCE_KIND = 'cms';

/** An address typed by hand. */
export const ADDRESS_REFERENCE_KIND = 'url';

/** A reference that leads nowhere. */
export const NO_REFERENCE_KIND = 'none';

/** The field of an address reference holding the address. */
export const ADDRESS_FIELD = 'u';

/** A complete web address is eligible for the nightly check. Other link forms stay editable too. */
export const outsideAddress = (text: string): boolean => /^https?:\/\/[^/\\\s?#]+/i.test(text);

export const isAddress = (text: string): boolean =>
    outsideAddress(text) || /^(?:\/(?![/\\])|#|(?:mailto|tel):.)/i.test(text);
