/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor's header offers: a badge while the draft holds a change the shop has not got, the way to the
 * menu's versions, the way to save the version on the screen at once, and the way to make it live.
 *
 * They read in that order because they are one sentence: there is something unsaved, here is every version, here is
 * how to save this one, and then it can go live. What goes live is a stored version, so publishing one that holds a
 * change the shop has not got saves it first; that is the screen's to do, and the way in waits only while there is no
 * version to publish yet.
 *
 * What saving and making live are called follows the kind of the version: the draft is saved and published, a
 * campaign is saved and scheduled. An admin who may not change the menu has nothing to save and is offered neither
 * the badge nor the saving; one who may change it and not publish is offered to ask for that in the same place.
 * Whether the header has either is the screen's to say, since it is the screen that knows what the admin may do; the
 * way to the versions is everybody's.
 */
import type { JSX } from 'preact';
import { Badge, Button, Icon, LinkButton, usePage } from '@hryvinskyi/admin-ui';
import type { VersionKind } from '../domain/menu-versions.ts';

/** The header's "Publish", where the focus returns when its drawer closes. */
export const PUBLISH_ID = 'mega-menu-editor-publish';

/** A control of the header: what it does, null while it may not, and whether it is on its way. */
export interface HeaderControl {
    readonly run: (() => void) | null;
    readonly busy: boolean;
}

export interface HeaderActionsProps {
    /** The kind of the version on the screen. */
    readonly kind: VersionKind;
    /** The address of the menu's page of versions. */
    readonly versions: string;
    /** Whether the version holds a change the shop has not got. */
    readonly unsaved: boolean;
    /** Saves the version on the screen now; null when this admin may not change the menu. */
    readonly save: HeaderControl | null;
    /** Makes the version live, or asks for that; null when this admin may do neither. */
    readonly publish: (HeaderControl & { readonly offers: 'publish' | 'ask' }) | null;
}

/** What the header calls saving and making live for each kind of version, and the glyph of the second. */
const WORDS: { readonly [K in VersionKind]: { readonly save: string; readonly publish: string; readonly glyph: string } } = {
    draft: { save: 'editor.save.draft', publish: 'editor.publish.open', glyph: 'arrow_forward' },
    regular: { save: 'editor.save.draft', publish: 'editor.publish.open', glyph: 'arrow_forward' },
    campaign: { save: 'editor.save.campaign', publish: 'editor.publish.schedule', glyph: 'event' },
};

/** What asking for the draft to be published is called, in the place of publishing it. */
const ASKING = { publish: 'editor.publish.ask', glyph: 'arrow_forward' };

export function HeaderActions(props: HeaderActionsProps): JSX.Element {
    const { kind, versions, unsaved, save, publish } = props;
    const { t } = usePage().translator;
    const words = WORDS[kind];
    const making = publish?.offers === 'ask' ? ASKING : words;

    return (
        <>
            {save === null || !unsaved ? null : <Badge variant="warn">{t('editor.save.unsaved')}</Badge>}
            <LinkButton href={versions} variant="quiet">
                <Icon name="history" size={18} />
                {t('editor.header.versions')}
            </LinkButton>
            {save === null ? null : (
                <Button variant="tertiary" disabled={save.run === null || !unsaved || save.busy} onClick={save.run ?? undefined}>
                    {t(words.save)}
                </Button>
            )}
            {publish === null ? null : (
                <Button
                    variant="primary"
                    iconEnd={making.glyph}
                    id={PUBLISH_ID}
                    busy={publish.busy}
                    disabled={publish.run === null}
                    onClick={publish.run ?? undefined}
                >
                    {t(making.publish)}
                </Button>
            )}
        </>
    );
}
