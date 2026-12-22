/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { FieldRow, usePage } from '@hryvinskyi/admin-ui';
import type { BlockReading } from '../application/ports.ts';
import type { CatalogueCategory } from '../domain/catalogue-rows.ts';
import { pageOf } from './linked-naming.ts';
import { ReadField } from './PartFormRead.tsx';
import { useBlockRead } from './use-block-read.ts';

function Contents({ label, value, help }: { label: string; value: string; help?: string | undefined }): JSX.Element {
    return (
        <div aria-live="polite">
            <FieldRow controlId="mega-menu-contents" label={label} labelFor={false} helpPlacement="below" help={help}>
                <ReadField id="mega-menu-contents" icon="sync" value={value} />
            </FieldRow>
        </div>
    );
}

type Read = (reader: BlockReading, storeId: number, signal: AbortSignal) => Promise<readonly string[]>;

export function RightNow({ source, count, categoryId }: {
    source: string | null; count: number; categoryId: number | null | undefined;
}): JSX.Element {
    const { t } = usePage().translator;
    const read = useMemo<Read | null>(() => {
        if (!source || categoryId === undefined || count < 1) {
            return null;
        }

        return (reader, storeId, signal) => reader.products({ storeId, source, categoryId, count }, signal);
    }, [categoryId, count, source]);
    const result = useBlockRead(read);
    const label = t('editor.block.rightNow');
    if (categoryId === undefined) {
        return <Contents label={label} value={t('editor.block.none')} />;
    }
    if (result.kind === 'ready') {
        return <Contents label={label} value={result.rows.join(', ') || t('editor.block.none')}
            help={result.rows.length < count ? t('editor.block.fewer', count, result.rows.length) : t('editor.block.worked')} />;
    }

    return <Contents label={label} value={t(result.kind === 'loading' ? 'editor.block.loading' : 'editor.block.failed')} />;
}

export function ValuesNow({ attribute, category }: {
    attribute: string | null; category: CatalogueCategory | undefined;
}): JSX.Element {
    const { t } = usePage().translator;
    const categoryId = category?.id;
    const read = useMemo<Read | null>(() => {
        if (!attribute || !categoryId) {
            return null;
        }

        return async (reader, storeId, signal) => {
            const rows = await reader.values({ storeId, categoryId, attribute }, signal);

            return rows.map((row) => row.label + ' ' + row.count);
        };
    }, [categoryId, attribute]);
    const result = useBlockRead(read);
    const example = category?.url && attribute ? pageOf(category.url) + '?' + attribute + '=…' : null;
    const text = result.kind === 'ready' ? result.rows.join(' · ') : '';
    const pending = result.kind === 'loading' || result.kind === 'failed';

    return <Contents label={t('editor.block.values')}
        value={pending ? t('editor.block.' + result.kind) : text || t('editor.form.none')}
        help={category && example ? t('editor.block.valueHelp', category.name, example) : undefined} />;
}
