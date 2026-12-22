/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { ComponentChildren } from 'preact';
import { Icon, usePage, type Translator } from '@hryvinskyi/admin-ui';
import type { PreviewMode } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { PHONE } from '../domain/column-widths.ts';
import { shownOn, type InspectorScreens } from '../domain/preview-frame.ts';
import type { PartMarking } from './tree-marks.ts';

interface Props {
    readonly screens: InspectorScreens | null;
    readonly choose: (screen: string) => void;
    readonly mode: PreviewMode;
    readonly change: (mode: PreviewMode) => void;
    readonly children?: ComponentChildren;
}

const modes: Record<PreviewMode, string> = { edit: 'edit', try: 'touch_app' };

export function screenMarking(screens: InspectorScreens | null, t: Translator['t']): PartMarking {
    if (!screens) {
        return () => [];
    }
    const { current, code, bars } = screens;
    const label = current === PHONE ? t('editor.preview.phones')
        : t('editor.preview.from', current, bars.find(point => point.name === current)?.width ?? 0);
    return part => shownOn(part.values, code, current) ? [] : [{
        icon: 'phonelink_off', tone: 'warning', label: t('editor.preview.hidden', label),
    }];
}

export function PreviewToolbar({ screens, choose, mode, change, children }: Props) {
    const { t } = usePage().translator;
    const first = screens?.bars[0];
    const option = (value: PreviewMode) => (
        <button type="button" key={value} aria-pressed={mode === value} onClick={() => change(value)}>
            <Icon name={modes[value]} size={16} />{t('editor.preview.' + value)}
        </button>
    );
    return (
        <>
            <div class="mega-menu-preview-tools">
                {children}
                <div class="mega-menu-preview-choices" role="group" aria-label={t('editor.preview.mode')}>
                    {option('edit')}{option('try')}
                </div>
            </div>
            {screens && first && (
                <div class="mega-menu-preview-screens">
                    <span class="mega-menu-view-as__label"><Icon name="devices" size={18} />{t('editor.form.screen')}</span>
                    <div class="mega-menu-preview-choices" role="group" aria-label={t('editor.form.screen')}>
                        {[{ name: PHONE, width: first.width }, ...screens.bars].map(({ name, width }) => (
                            <button key={name} type="button" data-mm-bp={name} aria-pressed={screens.current === name}
                                aria-label={name === PHONE ? t('editor.preview.drawer', width) : t('editor.preview.from', name, width)}
                                onClick={() => choose(name)}>
                                {name === PHONE ? t('editor.preview.phone') : name}
                                <small>{name === PHONE ? t('editor.preview.below', width) : width}</small>
                            </button>
                        ))}
                    </div>
                    <span class="mega-menu-preview-screens__note">{t('editor.preview.screens', screens.label)}</span>
                </div>
            )}
        </>
    );
}
