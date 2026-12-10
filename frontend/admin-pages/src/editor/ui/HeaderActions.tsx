/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor's header offers: a badge while the draft holds a change the shop has not got, the way to save that
 * change at once, and the way to make the menu live.
 *
 * The three read in that order because they are one sentence: there is something unsaved, here is how to save it, and
 * then the menu can go live. Publishing is offered only while the draft on the screen is the one the shop has
 * stored — what goes live is a stored version, so a change the shop has not got could not be in it — and the badge
 * beside it says why it is refused.
 *
 * An admin who may not change the menu has nothing to save and is offered neither the badge nor the saving; one whose
 * role may not publish is offered no publishing at all, rather than a control that would refuse them. Whether the
 * header has any of the three is the screen's to say, since it is the screen that knows what the admin may do.
 */
import type { JSX } from 'preact';
import { Badge, Button, usePage } from '@hryvinskyi/admin-ui';

/** The header's "Publish", where the focus returns when its drawer closes. */
export const PUBLISH_ID = 'mega-menu-editor-publish';

export interface HeaderActionsProps {
    /** Whether the draft holds a change the shop has not got. */
    readonly unsaved: boolean;
    /** Whether a save is on its way. */
    readonly saving: boolean;
    /** Saves what is on the screen now; null when this admin may not change the menu. */
    readonly onSave: (() => void) | null;
    /** Asks before making the menu live; null when this admin may not publish. */
    readonly onPublish: (() => void) | null;
    /** Whether a publish is on its way. */
    readonly publishing: boolean;
}

export function HeaderActions(props: HeaderActionsProps): JSX.Element {
    const { unsaved, saving, onSave, onPublish, publishing } = props;
    const { t } = usePage().translator;

    return (
        <>
            {onSave === null || !unsaved ? null : <Badge variant="warn">{t('editor.save.unsaved')}</Badge>}
            {onSave === null ? null : (
                <Button variant="tertiary" disabled={!unsaved || saving} onClick={onSave}>
                    {t('editor.save.draft')}
                </Button>
            )}
            {onPublish === null ? null : (
                <Button
                    variant="primary"
                    iconEnd="arrow_forward"
                    id={PUBLISH_ID}
                    busy={publishing}
                    disabled={unsaved}
                    onClick={onPublish}
                >
                    {t('editor.publish.open')}
                </Button>
            )}
        </>
    );
}
