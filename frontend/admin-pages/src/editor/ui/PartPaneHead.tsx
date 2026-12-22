/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The head of a pane that shows one part: the trail of the parts above it, the part's own name, its kind, and the
 * way back. It is the same on every pane of a part, so a person knows where they are whichever of them is open; the
 * trail reads the parts by the very names the tree's rows carry, so a part is called one thing on this screen.
 */
import type { JSX } from 'preact';
import type { InspectorScreens } from '../domain/preview-frame.ts';
import { PaneHead, usePage } from '@hryvinskyi/admin-ui';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import { NOTHING_LINKED, type LinkedThings } from '../domain/linked-things.ts';
import type { Part } from '../domain/tree.ts';
import { useLinked } from './linked-naming.ts';
import { partBadge, partHeading } from './part-heading.ts';
import { useTitleView } from './title-view.ts';
import { holders, partName } from './tree-layout.ts';

export interface PartPaneHeadProps {
    readonly part: Part;
    readonly screens?: InspectorScreens | null | undefined;
    readonly descriptions: Descriptions;
    /** The bar the part stands in, which says where it stands; nothing leaves the trail out. */
    readonly parts?: readonly Part[] | undefined;
    /** What the way back says it does; translated. */
    readonly backLabel: string;
    readonly onBack: () => void;
}

/** How the trail reads between one part and the part it stands in. */
const ALONG = ' › ';

export function trailTo(
    descriptions: Descriptions,
    parts: readonly Part[],
    partId: string,
    linked: LinkedThings = NOTHING_LINKED,
    view: string | null = null
): readonly string[] {
    return holders(parts, partId).map(({ part }) => partName(descriptions, part, linked, view));
}

/** The drawer identifies the bar item. A block's inspector also names the column it stands in. */
export function usePartHeading(
    descriptions: Descriptions,
    parts: readonly Part[] | undefined,
    part: Part
): { readonly name: string; readonly bar: string; readonly inspector: string | undefined } {
    const { t } = usePage().translator;
    const linked = useLinked();
    const view = useTitleView().code;
    const name = partName(descriptions, part, linked, view);
    const trail = holders(parts ?? [], part.id);
    const top = trail[0];
    const parent = trail.at(-1);
    const root = t('editor.form.bar');
    const bar = top ? [root, partName(descriptions, top.part, linked, view)].join(ALONG) : root;
    const inspector = parent && parent !== top && partKind(descriptions, parent.part.kind)?.placeOfChildren === 'column'
        ? [bar, t('editor.form.columnNumber', parent.index + 1)].join(ALONG)
        : bar;

    return { name, bar, inspector: parts && inspector };
}

export function PartPaneHead(props: PartPaneHeadProps): JSX.Element {
    const { part, descriptions, parts, screens } = props;
    const { t } = usePage().translator;
    const linked = useLinked();
    const view = useTitleView().code;
    const heading = usePartHeading(descriptions, parts, part);

    return (
        <div data-pane-head>
            <PaneHead
                onBack={props.onBack}
                backLabel={props.backLabel}
                path={heading.inspector}
                title={partHeading(t, descriptions, part, { linked, view, screens, bar: parts })}
                badge={partBadge(t, descriptions, parts, part)}
            />
        </div>
    );
}
