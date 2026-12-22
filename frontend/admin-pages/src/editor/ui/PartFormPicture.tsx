/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The field of a picture a part shows: the file chosen in the media gallery, named with its own size and weight, and
 * the size the part shows it at.
 *
 * A picture chosen is read before it is written, since the height it is shown at follows its proportions: a file the
 * shop cannot show as a picture is said to be so and written nowhere. A screen with no way to the gallery shows the
 * picture and offers no other.
 */
import type { JSX } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { Button, usePage } from '@hryvinskyi/admin-ui';
import type { PictureFile } from '../application/ports.ts';
import { LONGEST_SIDE, shownAt, shownPictureOf } from '../domain/shown-picture.ts';
import { PicturePortsContext } from './picture-ports.ts';
import type { ControlProps } from './PartFormTypes.ts';
import { usePictureChoice } from './use-picture-choice.ts';

/** The name of a file of the gallery, without the folders it stands in. */
const nameOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

const BYTES_IN_KB = 1024;
const sides: readonly ('w' | 'h')[] = ['w', 'h'];

export function PictureSizeControl({ id, value, readOnly, onChange, Nested, descriptions, field }: ControlProps): JSX.Element | null {
    const { t } = usePage().translator;
    const held = shownPictureOf(value);

    return held && (
        <div class="mega-menu-picture-size" key={held.file}>
            {sides.map((side) => (
                <Nested key={side} id={id + '-' + side} descriptions={descriptions} value={held[side]}
                    field={{ ...field, type: 'number', name: side, label: t(side === 'w' ? 'editor.form.width' : 'editor.block.height'),
                        minimum: 1, maximum: LONGEST_SIDE, required: true }}
                    readOnly={readOnly} onChange={(size) => onChange({ ...held, [side]: size })} />
            ))}
        </div>
    );
}

export function ShownPictureControl(props: ControlProps): JSX.Element {
    const { id, value, readOnly, onChange } = props;
    const { t } = usePage().translator;
    const { choosing, files } = useContext(PicturePortsContext);
    const held = shownPictureOf(value);
    const [facts, setFacts] = useState<{ readonly file: string; readonly picture: PictureFile } | null>(null);
    const [unreadable, setUnreadable] = useState(false);
    const reading = useRef<AbortController | null>(null);
    /** Reads a file; `then` is told nothing for a file the shop cannot show and for one that could not be read. */
    const read = (path: string, then: (picture: PictureFile | null) => void): void => {
        if (files === null) {
            return;
        }
        reading.current?.abort();
        const asking = new AbortController();
        reading.current = asking;
        void files.of(path, asking.signal).then(
            (picture) => {
                if (!asking.signal.aborted) {
                    if (picture !== null) {
                        setFacts({ file: path, picture });
                    }
                    then(picture);
                }
            },
            () => {
                if (!asking.signal.aborted) {
                    then(null);
                }
            }
        );
    };
    useEffect(() => {
        if (held !== null && facts?.file !== held.file) {
            read(held.file, () => undefined);
        }
    }, [held?.file]);
    useEffect(() => () => reading.current?.abort(), []);
    const choice = usePictureChoice(files === null ? null : choosing, (path) => {
        setUnreadable(false);
        read(path, (picture) => {
            if (picture === null) {
                setUnreadable(true);
            } else {
                onChange(shownAt(path, held, picture));
            }
        });
    });
    const known = held !== null && facts?.file === held.file ? facts.picture : null;

    return (
        <div id={id} class="mega-menu-editor__picture">
            <span class="mega-menu-design__file">
                {held === null ? t('editor.partDesign.noPicture') : [
                    nameOf(held.file),
                    ...(known === null
                        ? []
                        : [t('editor.form.picture.size', known.width, known.height, Math.round(known.bytes / BYTES_IN_KB))]),
                ].join(' · ')}
            </span>
            {readOnly ? null : choosing === null || files === null ? (
                <p class="hui-field__help">{t('editor.partDesign.pictureNotHere')}</p>
            ) : (
                <Button icon="image" busy={choice.busy} onClick={choice.choose}>
                    {t(held === null ? 'editor.partDesign.choosePicture' : 'editor.partDesign.changePicture')}
                </Button>
            )}
            {held === null ? null : <p class="hui-field__help">{t('editor.form.picture.shown', held.w, held.h)}</p>}
            {props.control !== 'pictureFile' && <PictureSizeControl {...props} />}
            {choice.failed ? <p class="hui-field__error">{t('editor.partDesign.pictureFailed')}</p> : null}
            {unreadable ? <p class="hui-field__error">{t('editor.form.picture.unreadable')}</p> : null}
        </div>
    );
}
