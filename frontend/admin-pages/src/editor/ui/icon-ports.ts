/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The way to the icons of the shop's sets that a part's form takes. The form's control reads it through the context,
 * so it reaches the icons without every control between the screen and it passing them on.
 */
import { createContext } from 'preact';
import type { Logger } from '@hryvinskyi/admin-ui';
import type { Timers } from '../application/autosave.ts';
import type { IconFinding } from '../application/ports.ts';

export interface IconPorts {
    /** Finding icons; null where the page carries no address to ask. */
    readonly finding: IconFinding | null;
    readonly timers: Timers;
    readonly logger: Logger;
}

/** Ports that ask nothing, for a form drawn outside the screen that provides them. */
const NO_ICONS: IconPorts = Object.freeze({
    finding: null,
    timers: { after: () => (): void => undefined },
    logger: { error: (): void => undefined },
});

export const IconPortsContext = createContext<IconPorts>(NO_ICONS);
