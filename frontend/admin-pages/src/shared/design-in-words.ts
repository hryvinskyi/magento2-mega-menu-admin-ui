/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The menu's Design in words: the name of each field and of each choice, as its card names them. A change of the
 * Design reads the same in the lists of changes as it was made.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import type { FieldChange } from './adapters/changes.ts';
import { isFields, type StoredValue } from './domain/stored-values.ts';

/** The phrase of each choice a field of the Design offers. */
export const DESIGN_CHOICES = Object.freeze({
    align: { center: 'editor.design.alignCenter', left: 'editor.design.alignLeft' },
    trigger: { hover: 'editor.design.hover', click: 'editor.design.click' },
    anim: { fade: 'editor.design.fade', shift: 'editor.design.shift', none: 'editor.design.noAnimation' },
    mobile: { drill: 'editor.design.drill', accordion: 'editor.design.accordion' },
    images: { open: 'editor.design.picturesOpen', page: 'editor.design.picturesPage' },
    submenus: { page: 'editor.design.submenusPage', needed: 'editor.design.submenusNeeded' },
    caps: { caps: 'editor.design.capitals', asTyped: 'editor.design.asTyped' },
});

type Say = (value: StoredValue, t: Translator['t']) => string;

/** Says one of the choices; a value left to the store or to the theme is said as `unset`. */
const choice = (words: Readonly<Record<string, string>>, unset = ''): Say => (value, t) => {
    if (typeof value !== 'string') return '';
    const phrase = Object.hasOwn(words, value) ? words[value] : undefined;
    return phrase === undefined ? value || (unset && t(unset)) : t(phrase);
};

const { align, trigger, anim, mobile, images, submenus, caps } = DESIGN_CHOICES;
const FIELDS: ReadonlyMap<string, { readonly label: string; readonly say: Say }> = new Map(Object.entries({
    align: { label: 'editor.design.align', say: choice(align) },
    caps: { label: 'editor.design.letters', say: (value, t) => t(value ? caps.caps : caps.asTyped) },
    from: {
        label: 'editor.design.barFrom',
        say: (value, t) => (isFields(value) ? Object.values(value).join(', ') : '') || t('change.themeOwn'),
    },
    trigger: { label: 'editor.design.trigger', say: choice(trigger) },
    anim: { label: 'editor.design.animation', say: choice(anim) },
    mobile: { label: 'editor.design.mobile', say: choice(mobile) },
    bottom: { label: 'editor.design.bottom', say: (value, t) => t(value ? 'change.on' : 'change.off') },
    images: { label: 'editor.design.pictures', say: choice(images, 'change.storeSetting') },
    submenus: { label: 'editor.design.submenus', say: choice(submenus, 'change.storeSetting') },
    hl: { label: 'editor.design.accentField', say: (value, t) => (typeof value === 'string' && value) || t('editor.design.themeAccent') },
} satisfies Record<string, { readonly label: string; readonly say: Say }>));

/** One changed field: "Alignment: Left → Centred." A field the card does not have is named as it is stored. */
export function designChangeInWords({ field, before, after }: FieldChange, t: Translator['t']): string {
    const known = FIELDS.get(field);
    if (known === undefined) return field + '.';
    const [was, is] = [known.say(before, t), known.say(after, t)];
    return t(known.label) + ': ' + (was && was !== is ? was + ' → ' : '') + is + '.';
}
