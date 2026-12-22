/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a part says of its own design in words: the list the tree's mark, the inspector's row and the end of the
 * design's form print, each group worded by the page's phrases and joined with commas; and the mark of a part that
 * sets any of it.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import { designOf, hasOwnDesign, ownDesignWords, type DesignWord } from '../domain/own-design.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import type { PartMarking } from './tree-marks.ts';

/** The phrase of each group of a design a part may set. */
const WORDS = Object.freeze({
    colour: 'editor.partDesign.word.colour',
    background: 'editor.partDesign.word.background',
    type: 'editor.partDesign.word.type',
    spacing: 'editor.partDesign.word.spacing',
    shape: 'editor.partDesign.word.shape',
    icon: 'editor.partDesign.word.icon',
    picture: 'editor.partDesign.word.picture',
    heading: 'editor.partDesign.word.heading',
    links: 'editor.partDesign.word.links',
    panel: 'editor.partDesign.word.panel',
} satisfies Record<DesignWord, string>);

/** What the design sets, as the words a person reads, comma-separated. */
export const ownDesignList = (t: Translator['t'], design: StoredObject): string =>
    ownDesignWords(design).map((word) => t(WORDS[word])).join(', ');

/** The mark of a part that sets something of its own design: the glyph of a palette, in the accent's tone. */
export const ownDesignMarking = (t: Translator['t']): PartMarking => (part) => {
    const design = designOf(part.values);

    return hasOwnDesign(design)
        ? [{ icon: 'palette', tone: 'accent', label: t('editor.partDesign.mark', ownDesignList(t, design)) }]
        : [];
};
