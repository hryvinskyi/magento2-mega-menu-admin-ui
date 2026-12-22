/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The pane of the Design tab for a picked part: the part's head, whose way back shows the menu's own Design again,
 * and under it the part's own design, which the screen hands in. The part stays picked while the tab changes, so the
 * Items tab opens its settings and this tab its design.
 */
import type { ComponentChildren, JSX } from 'preact';
import { usePage } from '@hryvinskyi/admin-ui';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { InspectorScreens } from '../domain/preview-frame.ts';
import type { Part } from '../domain/tree.ts';
import { PartPaneHead } from './PartPaneHead.tsx';

export interface PartDesignPaneProps {
    /** The picked part, whose design the pane shows. */
    readonly part: Part;
    readonly screens: InspectorScreens | null;
    readonly descriptions: Descriptions;
    /** The bar the part stands in, which says where it stands. */
    readonly parts: readonly Part[];
    /** Shows the menu's own Design again, the part no longer picked. */
    readonly onBack: () => void;
    /** The part's own design. */
    readonly children?: ComponentChildren;
}

export function PartDesignPane(props: PartDesignPaneProps): JSX.Element {
    const { t } = usePage().translator;

    return (
        <section class="hui-card mega-menu-inspector">
            <PartPaneHead
                part={props.part}
                screens={props.screens}
                descriptions={props.descriptions}
                parts={props.parts}
                backLabel={t('editor.tabs.backToDesign')}
                onBack={props.onBack}
            />
            <div class="hui-card__body">{props.children}</div>
        </section>
    );
}
