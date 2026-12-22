/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { ToThePreview } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { FramedMenu } from './FramedMenu.tsx';

interface Props {
    /** What tells this menu from the one beside it. */
    readonly label: string;
    readonly src: string;
    /** What the menu shows once it is drawn; null leaves it as it comes. */
    readonly tell: ToThePreview | null;
    readonly words: { readonly busy: string; readonly failed: string; readonly retry: string };
    /** Asks for the whole comparison again. */
    readonly reload: () => void;
}

/** One menu of a comparison under its name: on a computer's screen, as high as an open submenu needs. */
export function ComparedMenu({ label, src, tell, words, reload }: Props) {
    return <div class="hui-field">
        <span class="hui-field__label">{label}</span>
        <FramedMenu key={src} src={src} width={1120} height={500} tell={tell} words={{ title: label, ...words }} reload={reload} />
    </div>;
}
