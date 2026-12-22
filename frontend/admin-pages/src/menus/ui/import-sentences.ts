/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sentences of the drawer "Import a menu", chosen from the phrases the server sent for the codes the domain gives:
 * what a link this shop does not have is and where it is linked from, the label of each way it can go and what the
 * chosen way does, and why a file is no file to import. Each code has its own sentence in an exhaustive map. Names
 * and places are joined the admin's locale's way; whatever came from the file is a value of a phrase, printed as text.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import {
    kilobytes,
    type FileLine,
    type FileLineCode,
    type ImportRefusal,
    type ImportRefusalCode,
    type LinkChoice,
    type LinkEffect,
    type LinkEffectCode,
    type LinkKind,
    type MissingLink,
} from '../domain/menu-import.ts';

/** A sentence in two parts: what it is, in bold, then what it means. */
export interface Notice {
    readonly title: string;
    readonly text: string;
}

const LINK_TITLES = {
    cat: 'menus.import.link.cat',
    cms: 'menus.import.link.cms',
    other: 'menus.import.link.other',
} as const satisfies Readonly<Record<LinkKind, string>>;

const LINK_PLACES = {
    cat: 'menus.import.where.cat',
    cms: 'menus.import.where.cms',
    other: 'menus.import.where.other',
} as const satisfies Readonly<Record<LinkKind, string>>;

const CHOICES = {
    leaveOut: 'menus.import.choice.leaveOut',
    keepAddress: 'menus.import.choice.keepAddress',
} as const satisfies Readonly<Record<LinkChoice, string>>;

const EFFECTS: { readonly [C in LinkEffectCode]: (effect: LinkEffect<C>, words: Translator) => string } = {
    leaveOut: ({ rest, submenu, block }, words) => [
        words.t('menus.import.effect.leaveOut'),
        ...(rest.length === 0 ? [] : [words.t('menus.import.effect.rest', words.list(rest))]),
        ...(submenu ? [words.t('menus.import.effect.submenu')] : []),
        ...(block ? [words.t('menus.import.effect.block')] : []),
    ].join(' '),
    keepAddress: (effect, words) => words.t('menus.import.effect.keepAddress', effect.address),
};

const FILE_LINES: { readonly [C in FileLineCode]: (line: FileLine<C>, words: Translator) => string } = {
    none: () => '',
    reading: (_line, words) => words.t('menus.import.reading'),
    size: (line, words) => words.t('menus.import.size', words.n(line.kilobytes)),
    exported: (line, words) => words.t('menus.import.sizeFrom', words.n(line.kilobytes), line.day, line.shop),
};

const REFUSALS: { readonly [C in ImportRefusalCode]: (refusal: ImportRefusal<C>, words: Translator) => Notice } = {
    tooLarge: (refusal, words) => ({
        title: words.t('menus.import.tooLarge.title'),
        text: words.t('menus.import.tooLarge.text', words.n(kilobytes(refusal.limit))),
    }),
    notExport: (refusal, words) => ({
        title: words.t('menus.import.notExport.title'),
        text: refusal.firstMember === ''
            ? words.t('menus.import.notExport.unnamed')
            : words.t('menus.import.notExport.text', refusal.firstMember),
    }),
    invalid: (refusal, words) => ({
        title: words.t('menus.import.invalid.title'),
        text: words.t('menus.import.invalid.text', refusal.reason, refusal.path),
    }),
};

/** What a link this shop does not have is: the kind of thing and how the file names it. */
export const linkTitle = (link: MissingLink, words: Translator): string => words.t(LINK_TITLES[link.kind], link.label);

/** Where a link is linked from, and what this shop lacks. */
export const linkPlaces = (link: MissingLink, words: Translator): string =>
    words.t(LINK_PLACES[link.kind], words.list(link.usedIn));

export const choiceLabel = (choice: LinkChoice, words: Translator): string => words.t(CHOICES[choice]);

export const effectLine = <C extends LinkEffectCode>(effect: LinkEffect<C>, words: Translator): string =>
    EFFECTS[effect.code](effect, words);

/** The line under the file's name; empty when there is nothing to say. */
export const fileLineText = <C extends FileLineCode>(line: FileLine<C>, words: Translator): string =>
    FILE_LINES[line.code](line, words);

export const refusalNotice = <C extends ImportRefusalCode>(refusal: ImportRefusal<C>, words: Translator): Notice =>
    REFUSALS[refusal.code](refusal, words);
