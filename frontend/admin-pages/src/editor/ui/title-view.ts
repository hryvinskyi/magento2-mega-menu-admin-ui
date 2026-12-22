/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The store view the screen is looked at in, as far as titles go: the key its own titles are typed under, whether it
 * types the title every store view falls back to, and how it and the shop's default store view are named. A form
 * types a title for it and a row names a part as it reads there, without either being handed it.
 */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { DEFAULT_STORE_VIEW } from '../domain/field-values.ts';
import type { StoreWording } from '../domain/part-title.ts';

export type ViewedWording = StoreWording;

/** Titles as a screen that looks at no store view types them: the one every store view falls back to. */
export const DEFAULT_TITLE_VIEW: ViewedWording = Object.freeze({
    code: DEFAULT_STORE_VIEW,
    defaultWording: true,
    name: '',
    defaultName: '',
});

export const TitleViewContext = createContext<ViewedWording>(DEFAULT_TITLE_VIEW);

/** The wording of the store view the screen is looked at in. */
export const useTitleView = (): ViewedWording => useContext(TitleViewContext);
