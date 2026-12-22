/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The icons a part may have: the menu's own, each a press away, and behind "All icons" every icon of the sets the shop
 * offers. An icon chosen from a set stands before the menu's own as the chosen one, with its name and its set's; none
 * of the menu's own is then chosen, though one may have the same name.
 */
import type { JSX } from 'preact';
import { useContext, useId, useState } from 'preact/hooks';
import { Button, Icon, usePage } from '@hryvinskyi/admin-ui';
import { spokenIcon, type IconChoice } from '../domain/icons.ts';
import type { FieldChoice } from '../domain/kind-descriptions.ts';
import { IconDrawer } from './IconDrawer.tsx';
import { IconPortsContext } from './icon-ports.ts';
import { SetIcon } from './SetIcon.tsx';
import { useNamedIcon } from './use-named-icon.ts';

const ICON_SIZE = 20;

export interface IconChoicesProps {
    /** The menu's own icons. */
    readonly icons: readonly FieldChoice[];
    /** The sets the shop offers, by the names a person reads; none leaves only the menu's own. */
    readonly sets: readonly FieldChoice[];
    readonly chosen: IconChoice;
    /** Null when the admin may not change the part. */
    readonly onChoose: ((icon: IconChoice) => void) | null;
}

export function IconChoices({ icons, sets, chosen, onChoose }: IconChoicesProps): JSX.Element {
    const { t } = usePage().translator;
    const { finding, timers, logger } = useContext(IconPortsContext);
    const opener = useId();
    const { drawing, keep } = useNamedIcon(chosen);
    const [choosing, setChoosing] = useState(false);
    const setName = sets.find((set) => set.value === chosen.set)?.label ?? '';
    const spoken = spokenIcon(chosen.name);

    return (
        <div role="group" aria-label={t('editor.partDesign.icon')} class="mega-menu-design__icon-choices">
            {chosen.set === '' ? null : (
                <div class="mega-menu-design__set-icon">
                    <button
                        type="button"
                        class="mega-menu-design__icon"
                        aria-pressed={true}
                        aria-label={t('editor.partDesign.iconOfSet', spoken, setName)}
                        title={spoken}
                        disabled={onChoose === null}
                        onClick={(): void => onChoose?.(chosen)}
                    >
                        {drawing === null ? null : <SetIcon look={drawing.look} icon={drawing.icon} size={ICON_SIZE} />}
                    </button>
                    <span class="mega-menu-design__set-icon-name">{spoken}</span>
                    <span class="mega-menu-design__set-icon-set">{setName}</span>
                </div>
            )}
            <div class="mega-menu-design__icons">
                {icons.map((icon) => (
                    <button
                        key={icon.value}
                        type="button"
                        class="mega-menu-design__icon"
                        aria-pressed={chosen.set === '' && chosen.name === icon.value}
                        aria-label={spokenIcon(icon.value)}
                        title={spokenIcon(icon.value)}
                        disabled={onChoose === null}
                        onClick={(): void => onChoose?.({ name: icon.value, set: '' })}
                    >
                        <Icon name={icon.value} size={ICON_SIZE} />
                    </button>
                ))}
            </div>
            {finding === null || sets.length === 0 ? null : (
                <Button id={opener} variant="tertiary" disabled={onChoose === null} onClick={(): void => setChoosing(true)}>
                    {t('editor.partDesign.allIcons')}
                </Button>
            )}
            {finding !== null && choosing && onChoose !== null ? (
                <IconDrawer
                    finding={finding}
                    timers={timers}
                    logger={logger}
                    sets={sets}
                    chosen={chosen}
                    returnFocusId={opener}
                    onPick={(picked): void => {
                        keep(picked);
                        onChoose({ name: picked.icon.name, set: picked.set });
                        setChoosing(false);
                    }}
                    onClose={(): void => setChoosing(false)}
                />
            ) : null}
        </div>
    );
}
