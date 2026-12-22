/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Adding a block, or a column, to the part that holds them: which kinds the part takes, which of those can be added
 * at once, and the adding itself.
 *
 * What may be added is whatever the descriptions say stands where the holder's parts stand, in their order, so a kind
 * another module brings is offered without a line here changing. The kind chosen is added after everything the
 * holder holds, and the model says whether the kinds allow it.
 *
 * A new block leads where the part above it leads when its references accept that: a block added under an item linked
 * to a category shows that category. A kind whose starting values leave a required picture empty is added once the
 * person has chosen that picture in the media gallery, shown at the width of a block and as tall as its own
 * proportions make it, so the menu never holds a block it could not save; it cannot be added where the gallery cannot
 * be opened, nor can a kind that leaves any other required field empty.
 */
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import type { TreeEdit } from '../application/tree-edits.ts';
import { appendInsertion, blockDefaults, offeredKinds, unstartedFields } from '../domain/blocks.ts';
import type { Descriptions, FieldDescription, KindDescription } from '../domain/kind-descriptions.ts';
import { shownAt } from '../domain/shown-picture.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import type { Part } from '../domain/tree.ts';
import { listedCatalogue, useCatalogueStanding } from './catalogue-standing.ts';
import { PicturePortsContext } from './picture-ports.ts';
import { usePictureChoice } from './use-picture-choice.ts';

/** The one picture a new part of a kind must be given before it is added; null when it starts whole. */
const pictureFirst = (unstarted: readonly FieldDescription[]): FieldDescription | null =>
    unstarted.length === 1 && unstarted[0]?.type === 'shownPicture' ? unstarted[0] : null;

interface PictureFirstAdding {
    /** Whether a picture can be chosen on this screen at all. */
    readonly possible: boolean;
    /** Whether the gallery is open for the picture of a new part. */
    readonly busy: boolean;
    /** Whether the gallery could not be opened. */
    readonly failed: boolean;
    /** Whether the file chosen is no picture the shop can show. */
    readonly unreadable: boolean;
    /** Opens the gallery for the picture `field` of a new part of `kind`. */
    readonly start: (kind: KindDescription, field: FieldDescription) => void;
}

/**
 * Adding a part of a kind that starts with a picture the person chooses: the gallery is opened for it, the file chosen
 * is read for its proportions, and the part is added holding it; a file the shop cannot show adds nothing.
 */
function usePictureFirstAdding(add: (kind: KindDescription, values: StoredObject) => void): PictureFirstAdding {
    const { choosing, files } = useContext(PicturePortsContext);
    const waiting = useRef<{ readonly kind: KindDescription; readonly field: string } | null>(null);
    const reading = useRef<AbortController | null>(null);
    const [unreadable, setUnreadable] = useState(false);
    useEffect(() => () => reading.current?.abort(), []);
    const choice = usePictureChoice(files === null ? null : choosing, (path) => {
        const asked = waiting.current;
        if (asked === null || files === null) {
            return;
        }
        reading.current?.abort();
        const asking = new AbortController();
        reading.current = asking;
        void files.of(path, asking.signal).then(
            (picture) => {
                if (asking.signal.aborted) {
                    return;
                }
                if (picture === null) {
                    setUnreadable(true);
                } else {
                    add(asked.kind, { [asked.field]: shownAt(path, null, picture) });
                }
            },
            () => {
                if (!asking.signal.aborted) {
                    setUnreadable(true);
                }
            }
        );
    });

    return {
        possible: choosing !== null && files !== null,
        busy: choice.busy,
        failed: choice.failed,
        unreadable,
        start: (kind: KindDescription, field: FieldDescription): void => {
            waiting.current = { kind, field: field.name };
            setUnreadable(false);
            choice.choose();
        },
    };
}

/** One kind the holder takes, and whether it can be added as things stand. */
export interface OfferedBlock {
    readonly kind: KindDescription;
    /** Whether it can be added now: it starts whole, or starts with a picture the gallery can be asked for. */
    readonly startable: boolean;
}

export interface BlockAdding {
    /** Every kind the holder takes, in the order the shop describes them. */
    readonly offered: readonly OfferedBlock[];
    /** Whether the gallery is open for the picture of a block. */
    readonly busy: boolean;
    /** Whether the gallery could not be opened. */
    readonly failed: boolean;
    /** Whether the file chosen is no picture the shop can show. */
    readonly unreadable: boolean;
    /** Adds a part of the kind with this code after everything the holder holds, once whatever it starts with is in. */
    readonly add: (code: string) => void;
}

/**
 * @param holder The part whose parts are added to.
 * @param parts The bar the holder stands in.
 * @param onAdd Changes the menu.
 * @param onAdded Says that a part was added, which is after a picture was chosen for one that starts with it.
 */
export function useBlockAdding(
    descriptions: Descriptions,
    parts: readonly Part[],
    holder: Part,
    onAdd: (edit: TreeEdit) => void,
    onAdded?: () => void
): BlockAdding {
    const catalogue = listedCatalogue(useCatalogueStanding());
    const latest = useRef(parts);
    latest.current = parts;
    const defaults = (kind: KindDescription) => blockDefaults(descriptions, latest.current, holder.id, kind, catalogue);
    const missing = (kind: KindDescription) => unstartedFields(descriptions, kind, defaults(kind));
    const append = (kind: KindDescription, values: StoredObject = {}): void => {
        const insertion = appendInsertion(latest.current, holder.id, kind.code, {
            ...defaults(kind),
            ...values,
        });
        if (insertion !== null) {
            onAdd({ kind: 'add', insertion });
            onAdded?.();
        }
    };
    const pictured = usePictureFirstAdding(append);
    const offered = offeredKinds(descriptions, holder).map((kind): OfferedBlock => {
        const unstarted = missing(kind);

        return { kind, startable: unstarted.length === 0 || (pictured.possible && pictureFirst(unstarted) !== null) };
    });

    return {
        offered,
        busy: pictured.busy,
        failed: pictured.failed,
        unreadable: pictured.unreadable,
        add: (code: string): void => {
            const kind = offered.find((one) => one.startable && one.kind.code === code)?.kind;
            if (kind === undefined) {
                return;
            }
            const picture = pictureFirst(missing(kind));
            if (picture === null) {
                append(kind);
            } else {
                pictured.start(kind, picture);
            }
        },
    };
}
