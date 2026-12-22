/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { createContext } from 'preact';
import { useLayoutEffect, useMemo, useState } from 'preact/hooks';
import type { Translator } from '@hryvinskyi/admin-ui';
import type { FromThePreview, PreviewMode } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import type { WantedPreview } from '../application/live-preview.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { firstSubmenu, previewOpener } from '../domain/preview-frame.ts';
import { locate, type Part } from '../domain/tree.ts';
import { partMark } from './part-heading.ts';

interface TabSelection {
    readonly category: number | undefined;
    select(category: number): void;
}

export const PreviewTab = createContext<TabSelection | null>(null);

interface ActiveTab {
    readonly scope: string;
    readonly category: number;
    readonly manual: boolean;
}

export function usePreviewSelection(
    t: Translator['t'], descriptions: Descriptions, parts: readonly Part[], picked: Part | null, storeId: number | null,
    version: number, phone: boolean, mode: PreviewMode
) {
    const [active, setActive] = useState<ActiveTab | null>(null);
    const [last, remember] = useState<{ version: number; top: string } | null>(null);
    const chosen = picked && previewOpener(descriptions, parts, picked.id);
    const top = chosen ?? (phone ? null : last?.version === version
        ? locate(parts, last.top)?.part : firstSubmenu(descriptions, parts));
    const chosenId = chosen?.id;
    useLayoutEffect(() => {
        if (chosenId) {
            remember({ version, top: chosenId });
        }
    }, [chosenId, version]);
    const scope = (part: Part) => JSON.stringify([version, storeId, part.id, part.values['sub'], part.values['src']]);
    const key = top ? scope(top) : null;
    const selected = picked?.id ?? null;
    const label = picked ? partMark(t, descriptions, picked) : '';
    const id = top?.id ?? null;
    const category = active?.scope === key ? active.category : undefined;
    const manual = category !== undefined && active?.manual === true;
    const wanted = useMemo((): WantedPreview => ({
        mode, phone, top: id, selected, label, category, manual,
    }), [mode, phone, id, selected, label, category, manual]);
    const tabs = useMemo((): TabSelection => ({
        category,
        select: next => {
            if (key && next !== category) {
                setActive({ scope: key, category: next, manual: true });
            }
        },
    }), [category, key]);

    useLayoutEffect(() => {
        if (active && !parts.some(part => scope(part) === active.scope)) {
            setActive(null);
        }
    }, [active, parts, storeId, version]);

    function reported(message: FromThePreview<'submenuShown'>) {
        if (message.partId === null && selected) return;
        const part = parts.find(part => part.id === message.partId);
        setActive(part && message.tabCategoryId !== undefined
            ? { scope: scope(part), category: message.tabCategoryId, manual: false }
            : null);
    }

    return { wanted, tabs, reported };
}
