/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A colour as the engine stores it: a # and six hex digits, in lower case. What a person types is taken only once it
 * is one, so a half-typed value never becomes a colour of the menu; the engine checks it again when it saves.
 */

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

/** The colour `text` is, in the stored form; null when it is no hex colour. */
export const hexColour = (text: string): string | null => (HEX_COLOUR.test(text) ? text.toLowerCase() : null);
