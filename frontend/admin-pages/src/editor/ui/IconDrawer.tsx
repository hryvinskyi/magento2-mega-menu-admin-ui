/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The drawer "Choose an icon": every icon of the sets the shop offers, looked for by words, a set at a time.
 *
 * It opens on the set and the icon the part has now, with the search ready for words. A press on an icon hands it over
 * and nothing else does, so leaving the drawer changes nothing. The icons are one stop of the Tab key: the arrows move
 * among them, a row at a time up and down, and Home and End go to the first and the last. When a further page comes,
 * the focus goes on to the first icon of it.
 */
import type { JSX } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button, CardState, Drawer, tabAfterKey, tabIds, TextInput, usePage } from '@hryvinskyi/admin-ui';
import { foundIn, hasMoreIcons, visibleIcons, type IconSearchState } from '../application/icon-search.ts';
import type { IconFinding } from '../application/ports.ts';
import { iconAfterKey, openingAt, spokenIcon, type DrawnIcon, type IconChoice, type IconLook } from '../domain/icons.ts';
import type { FieldChoice } from '../domain/kind-descriptions.ts';
import type { IconPorts } from './icon-ports.ts';
import { SetIcon } from './SetIcon.tsx';
import { useIconSearch } from './use-icon-search.ts';
import type { SetDrawing } from './use-named-icon.ts';

const ICON_SIZE = 24;

export interface IconDrawerProps extends Pick<IconPorts, 'timers' | 'logger'> {
    readonly finding: IconFinding;
    /** The sets the shop offers, by the names a person reads. */
    readonly sets: readonly FieldChoice[];
    /** The icon the part has now. */
    readonly chosen: IconChoice;
    /** The id of the button that opens the drawer, which the focus returns to. */
    readonly returnFocusId: string;
    readonly onPick: (icon: SetDrawing) => void;
    readonly onClose: () => void;
}

interface SetTabsProps {
    readonly id: string;
    readonly sets: readonly FieldChoice[];
    readonly state: IconSearchState;
    readonly onTurn: (set: string) => void;
}

/** The sets as tabs, each with how many icons it has for the words looked for. */
function SetTabs({ id, sets, state, onTurn }: SetTabsProps): JSX.Element {
    const { t, n } = usePage().translator;
    const list = useRef<HTMLDivElement>(null);
    const codes = sets.map((set) => set.value);
    const onKeyDown = (event: KeyboardEvent): void => {
        const next = tabAfterKey(codes, state.set, event.key);
        if (next === null) {
            return;
        }
        event.preventDefault();
        onTurn(next);
        list.current?.querySelectorAll('button')[codes.indexOf(next)]?.focus();
    };

    return (
        <div ref={list} role="tablist" class="mega-menu-icons__sets" aria-label={t('editor.icons.sets')} onKeyDown={onKeyDown}>
            {sets.map(({ value, label }) => {
                const found = foundIn(state, value);
                const selected = value === state.set;

                return (
                    <button
                        key={value}
                        type="button"
                        role="tab"
                        id={tabIds(id, value).tab}
                        aria-controls={tabIds(id, value).panel}
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        onClick={(): void => onTurn(value)}
                    >
                        {label}
                        {found === null ? null : <span>{n(found)}</span>}
                    </button>
                );
            })}
        </div>
    );
}

interface IconGridProps {
    readonly look: IconLook;
    readonly icons: readonly DrawnIcon[];
    /** The name of the icon the part has now, in the set shown; null when it has none of it. */
    readonly chosen: string | null;
    /** The place of an icon the focus is to go on to; null leaves the focus where it is. */
    readonly goTo: number | null;
    readonly onPick: (icon: DrawnIcon) => void;
}

/** How many icons a row of the grid holds, as the page has laid them out. */
const columnsOf = (grid: HTMLElement): number =>
    getComputedStyle(grid).gridTemplateColumns.split(' ').length;

function IconGrid({ look, icons, chosen, goTo, onPick }: IconGridProps): JSX.Element {
    const { t } = usePage().translator;
    const grid = useRef<HTMLDivElement>(null);
    const [stop, setStop] = useState<string | null>(null);
    const placeOf = (name: string | null): number => icons.findIndex((icon) => icon.name === name);
    const at = [placeOf(stop), placeOf(chosen), 0].find((place) => place >= 0) ?? 0;
    const move = (to: number): void => {
        setStop(icons[to]?.name ?? null);
        grid.current?.querySelectorAll('button')[to]?.focus();
    };
    useLayoutEffect(() => {
        if (goTo !== null && goTo < icons.length) {
            move(goTo);
        }
    }, [goTo, icons.length]);
    const onKeyDown = (event: KeyboardEvent): void => {
        const columns = grid.current === null ? 1 : columnsOf(grid.current);
        const next = iconAfterKey({ count: icons.length, columns, at }, event.key);
        if (next !== null) {
            event.preventDefault();
            move(next);
        }
    };

    return (
        <div ref={grid} role="listbox" class="mega-menu-icons__grid" aria-label={t('editor.partDesign.icon')} onKeyDown={onKeyDown}>
            {icons.map((icon, place) => (
                <button
                    key={icon.name}
                    type="button"
                    role="option"
                    class="mega-menu-icons__icon"
                    aria-selected={icon.name === chosen}
                    aria-label={spokenIcon(icon.name)}
                    title={spokenIcon(icon.name)}
                    tabIndex={place === at ? 0 : -1}
                    onClick={(): void => onPick(icon)}
                >
                    <SetIcon look={look} icon={icon} size={ICON_SIZE} />
                </button>
            ))}
        </div>
    );
}

export function IconDrawer(props: IconDrawerProps): JSX.Element {
    const { finding, sets, chosen, timers, logger, returnFocusId, onPick, onClose } = props;
    const { t, tn } = usePage().translator;
    const id = useId();
    const [opening] = useState(() => openingAt(chosen, sets.map((set) => set.value)));
    const { state, actions } = useIconSearch(finding, opening, { timers, logger });
    const [goTo, setGoTo] = useState<number | null>(null);
    const icons = visibleIcons(state);
    const { found, set, asking } = state;
    const searchId = `${id}-search`;
    // After the drawer has taken the focus and noted what held it before, which gets it back on closing.
    useEffect(() => {
        document.getElementById(searchId)?.focus();
    }, [searchId]);
    const lookFor = (change: () => void): void => {
        setGoTo(null);
        change();
    };
    const total = foundIn(state, set);
    const nothing = found !== null && icons.length === 0 && !asking;
    const status = asking || total === null ? t('editor.icons.loading') : tn('editor.icons.found', total);

    return (
        <div class="mega-menu-icons">
            <Drawer title={t('editor.icons.title')} returnFocusId={returnFocusId} onClose={onClose}>
                <TextInput
                    id={searchId}
                    type="search"
                    width="full"
                    label={t('editor.icons.search')}
                    placeholder={t('editor.icons.search')}
                    value={state.words}
                    onInput={(words): void => lookFor(() => actions.type(words))}
                />
                <SetTabs id={id} sets={sets} state={state} onTurn={(next): void => lookFor(() => actions.turnTo(next))} />
                <div
                    role="tabpanel"
                    id={tabIds(id, set).panel}
                    class="mega-menu-icons__found"
                    aria-labelledby={tabIds(id, set).tab}
                    aria-busy={asking}
                >
                    {state.failure === null ? (
                        <p role="status" class={nothing ? 'hui-sr-only' : 'mega-menu-icons__count'}>{status}</p>
                    ) : null}
                    {found !== null && icons.length > 0 ? (
                        <IconGrid
                            look={found.look}
                            icons={icons}
                            chosen={set === opening.set ? opening.name : null}
                            goTo={goTo}
                            onPick={(icon): void => onPick({ set, look: found.look, icon })}
                        />
                    ) : null}
                    {found !== null && nothing ? (
                        <CardState kind="no-match" title={t('editor.icons.none', found.words)} text={t('editor.icons.noneNote')} />
                    ) : null}
                    {state.failure === null ? null : (
                        <CardState kind="failed" title={t('editor.icons.failed')} action={{ onClick: actions.goOn }} />
                    )}
                    {state.failure === null && hasMoreIcons(state) ? (
                        <div class="mega-menu-icons__more">
                            <Button
                                busy={asking}
                                onClick={(): void => {
                                    setGoTo(icons.length);
                                    actions.goOn();
                                }}
                            >
                                {t('editor.icons.more')}
                            </Button>
                        </div>
                    ) : null}
                </div>
            </Drawer>
        </div>
    );
}
