/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The stage of a storefront preview under the names the menu's styles give it, with the phone the frame stands in when
 * the menu is looked at on one.
 *
 * What is said when the preview did not come stands above the stage, among the region's other lines, and not on it.
 */
import type { JSX } from 'preact';
import {
    PreviewStage as Stage,
    type PreviewStageProps as StageProps,
    type StageClasses,
} from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';

const CLASSES: StageClasses = {
    stage: 'mega-menu-editor__stage',
    frame: 'mega-menu-editor__frame',
    leaving: 'mega-menu-editor__frame--leaving',
    shown: 'mega-menu-editor__frame--shown',
    next: 'mega-menu-editor__frame--next',
    updating: 'mega-menu-editor__updating',
    failed: 'mega-menu-editor__failed',
};

export interface PreviewStageProps extends Omit<StageProps, 'classes' | 'attributes' | 'failed'> {
    readonly phone: boolean;
}

export function PreviewStage({ phone, ...stage }: PreviewStageProps): JSX.Element {
    return <Stage {...stage} classes={CLASSES} attributes={{ 'data-phone': phone ? 'true' : undefined }} />;
}
