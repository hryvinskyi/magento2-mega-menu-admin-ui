/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The drawer "Publish this menu": what publishing does at all, then one line for each store view whose header will
 * show this menu — naming the menu that shows in that header now and therefore loses it — and at the footer's right
 * edge Cancel, then "Publish now".
 *
 * It says what will happen before it happens, because publishing can take the header of a store view from another
 * menu, and nobody should learn that after the fact. A menu that takes no header says so in its own line rather than
 * showing an empty list.
 *
 * Escape, the scrim, Close and Cancel leave without publishing. Confirming closes the drawer, and where the
 * publishing then stands is said above the regions, where the saving says it.
 */
import type { JSX } from 'preact';
import { Button, Drawer, Notice, usePage, type StoreView } from '@hryvinskyi/admin-ui';
import type { HeaderTakeover } from '../adapters/editor-document.ts';

export interface PublishDrawerProps {
    /** The headers publishing would take; empty when it changes no store view's header. */
    readonly headers: readonly HeaderTakeover[];
    /** The shop's store views, which is where their names come from. */
    readonly stores: readonly StoreView[];
    /** The element focus returns to when the drawer closes. */
    readonly returnFocusId: string;
    readonly onPublish: () => void;
    readonly onClose: () => void;
}

export function PublishDrawer(props: PublishDrawerProps): JSX.Element {
    const { headers, stores, returnFocusId, onPublish, onClose } = props;
    const { t } = usePage().translator;
    const nameOf = (storeId: number): string => stores.find((store) => store.id === storeId)?.name ?? '';

    return (
        <Drawer
            title={t('editor.publish.title')}
            aside={<span class="mega-menu-editor__drawer-text">{t('editor.publish.text')}</span>}
            onClose={onClose}
            returnFocusId={returnFocusId}
            actions={(
                <span class="mega-menu-editor__drawer-actions">
                    <Button variant="quiet" onClick={onClose}>{t('editor.publish.cancel')}</Button>
                    <Button variant="primary" iconEnd="arrow_forward" onClick={onPublish}>
                        {t('editor.publish.confirm')}
                    </Button>
                </span>
            )}
        >
            <div class="mega-menu-editor__publish">
                {headers.length === 0 ? (
                    <Notice tone="info" muted>{t('editor.publish.noHeaders')}</Notice>
                ) : (
                    <div class="hui-field">
                        <span class="hui-field__label">{t('editor.publish.headers')}</span>
                        <ul class="mega-menu-editor__takeovers">
                            {headers.map((header) => (
                                <li key={header.storeId}>
                                    {header.heldBy === null
                                        ? t('editor.publish.header.takes', nameOf(header.storeId))
                                        : t(
                                            'editor.publish.header.takesFrom',
                                            nameOf(header.storeId),
                                            header.heldBy.name
                                        )}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </Drawer>
    );
}
