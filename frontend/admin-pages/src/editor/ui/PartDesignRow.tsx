/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The last row of a part's settings: what design of its own the part has, in the words of the groups it sets, and the
 * button that opens that design in the Design tab with the part still picked.
 */
import type { JSX } from 'preact';
import { FieldRow, usePage } from '@hryvinskyi/admin-ui';
import { designOf, hasOwnDesign } from '../domain/own-design.ts';
import type { Part } from '../domain/tree.ts';
import { ReadField } from './PartFormRead.tsx';
import { ownDesignList } from './own-design-marking.ts';

export interface PartDesignRowProps {
    readonly part: Part;
    /** Shows the Design tab, on the part that is picked. */
    readonly onOpen: () => void;
}

export function PartDesignRow({ part, onOpen }: PartDesignRowProps): JSX.Element {
    const { t } = usePage().translator;
    const design = designOf(part.values);
    const id = `mega-menu-own-design-${part.id}`;

    return (
        <div class="mega-menu-form__section">
            <h4 class="mega-menu-form__heading">{t('editor.partDesign.row.group')}</h4>
            <FieldRow controlId={id} label={t('editor.partDesign.row.field')} labelFor={false}>
                <ReadField
                    id={id} icon="palette"
                    value={hasOwnDesign(design) ? ownDesignList(t, design) : t('editor.partDesign.row.none')}
                    action={{ label: t('editor.partDesign.row.open'), run: onOpen }}
                />
            </FieldRow>
        </div>
    );
}
