/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The rows the panes that add to the menu are made of: a glyph, what is added, a line or two about it and a word at
 * the end, pressed once to add it; and the headed group such rows stand in. Both panes draw their rows the same way,
 * so a thing to add looks like a thing to add wherever it is offered.
 */
import type { ComponentChildren, JSX } from 'preact';
import { Icon } from '@hryvinskyi/admin-ui';

export interface AddRowProps {
    /** The glyph of what is added; none draws no glyph. */
    readonly glyph: string;
    /** Translated: what is added. */
    readonly label: string;
    /** Translated: what tells it from the rest, one line each. */
    readonly about?: readonly string[] | undefined;
    /** Translated: the word at the end of the row. */
    readonly tag?: string | null | undefined;
    /** Whether nothing can be added with this row. */
    readonly disabled?: boolean | undefined;
    readonly onPress: () => void;
}

export function AddRow(props: AddRowProps): JSX.Element {
    const { glyph, label, tag } = props;

    return (
        <button type="button" class="mega-menu-add-row" disabled={props.disabled === true} onClick={props.onPress}>
            <span class="mega-menu-add-row__glyph" aria-hidden="true">
                {glyph === '' ? null : <Icon name={glyph} size={18} />}
            </span>
            <span class="mega-menu-add-row__text">
                <span class="mega-menu-add-row__label" data-row-label>{label}</span>
                {(props.about ?? []).map((line) => <span key={line} class="mega-menu-add-row__about">{line}</span>)}
            </span>
            {tag === undefined || tag === null ? null : <span class="mega-menu-add-row__tag">{tag}</span>}
        </button>
    );
}

export interface AddGroupProps {
    /** The id the heading has, which names the group. */
    readonly id: string;
    /** Translated. */
    readonly title: string;
    readonly children: ComponentChildren;
}

export function AddGroup({ id, title, children }: AddGroupProps): JSX.Element {
    return (
        <section class="mega-menu-add-group" role="group" aria-labelledby={id}>
            <h3 class="mega-menu-add-group__head" id={id}>{title}</h3>
            <div class="mega-menu-add-group__rows">{children}</div>
        </section>
    );
}
