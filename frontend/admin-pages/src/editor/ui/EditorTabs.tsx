/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The switch at the top of the menu's column between what a person edits: the menu's parts, its Design, and where it
 * is placed, drawn as one bar of three options, each with the glyph of what it holds. Changing the tab keeps the part that is picked; which pane each tab then shows is the column's to read.
 */
import type { ComponentChildren, JSX } from 'preact';
import { SegmentedControl, usePage } from '@hryvinskyi/admin-ui';
import { EDITOR_TABS, type EditorTab } from '../application/editor-state.ts';

const LABELS = Object.freeze({
    items: 'editor.tabs.items',
    design: 'editor.tabs.design',
    place: 'editor.tabs.place',
} satisfies Record<EditorTab, string>);

/** The glyph each tab is drawn with, before its name. */
const GLYPHS = Object.freeze({
    items: 'account_tree',
    design: 'palette',
    place: 'pin_drop',
} satisfies Record<EditorTab, string>);

export interface EditorTabsProps {
    readonly tab: EditorTab;
    readonly onTab: (tab: EditorTab) => void;
    /** What the open tab shows. */
    readonly children: ComponentChildren;
}

export function EditorTabs({ tab, onTab, children }: EditorTabsProps): JSX.Element {
    const { t } = usePage().translator;

    return (
        <>
            <div class="mega-menu-editor__tabs">
                <SegmentedControl
                    label={t('editor.tabs.label')}
                    value={tab}
                    options={EDITOR_TABS.map((value) => ({ value, label: t(LABELS[value]), icon: GLYPHS[value] }))}
                    onChange={(value: string): void => {
                        const chosen = EDITOR_TABS.find((one) => one === value);
                        if (chosen !== undefined) {
                            onTab(chosen);
                        }
                    }}
                />
            </div>
            <div class="mega-menu-editor__pane">{children}</div>
        </>
    );
}
