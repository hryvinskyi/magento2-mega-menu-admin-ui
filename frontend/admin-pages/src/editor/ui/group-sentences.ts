/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sentence the screen says for each rule that leaves a subcategory out of a category group.
 *
 * The rules are the engine's and travel as their own names, so this map has one sentence for each rule the engine
 * publishes today and one line for a rule it publishes later: a person then reads which rule it was rather than
 * nothing at all, and the sentence is added here when the wording is written.
 */
import { phrase, type Phrase } from '@hryvinskyi/admin-ui';

/** The phrase that says why each rule leaves a subcategory out. */
const LEFT_OUT_PHRASES: Readonly<Record<string, string>> = Object.freeze({
    notInMenus: 'editor.group.leftOut.notInMenus',
    nothingToBuy: 'editor.group.leftOut.nothingToBuy',
    leftOutByHand: 'editor.group.leftOut.leftOutByHand',
    hasItemOfItsOwn: 'editor.group.leftOut.hasItemOfItsOwn',
    beyondTheLimit: 'editor.group.leftOut.beyondTheLimit',
});

/** What the screen says about the rule that leaves a subcategory out. */
export function leftOutSentence(rule: string): Phrase {
    const known = LEFT_OUT_PHRASES[rule];

    return known === undefined ? phrase('editor.group.leftOut.other', rule) : phrase(known);
}
