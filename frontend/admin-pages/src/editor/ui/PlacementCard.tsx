/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The card "Placement": where the menu is shown — in the header, in place of the theme's own category menu, or
 * wherever a widget or a line of layout puts it — and one switch for each store view it may serve.
 *
 * Placed by hand, the card says how a widget or a layout names the menu: by its code. Each switch says, under it,
 * what its state does to the theme's own menu in that store view.
 *
 * A store view whose header another menu holds cannot take this menu into its header: one menu per place in a store
 * view. While the place is the header its switch is off and cannot be switched on, and it names the menu that holds
 * the header. Placed by hand, the header is not what this menu takes, so the store view may be switched on as any
 * other. The engine checks the same again when the draft is saved and published.
 *
 * With a part picked before the tab changed, the card offers the way back to that part's settings.
 *
 * An admin who may only look sees every control and can change none.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import {
    Button,
    Card,
    describedBy,
    FieldRow,
    Icon,
    RadioCards,
    Notice,
    usePage,
    type Translator,
} from '@hryvinskyi/admin-ui';
import type { EditorStore } from '../adapters/editor-document.ts';
import { PLACES, withPlace, withStoreView, type Place, type Placement } from '../domain/placement.ts';
import type { ThemeFamily } from '../domain/theme-family.ts';
import { LabelledSwitch } from './LabelledSwitch.tsx';

export interface PlacementCardProps {
    /** The code a widget or a layout names the menu by. */
    readonly menuCode: string;
    readonly placement: Placement;
    /** The store views the menu may be placed in, in the shop's order. */
    readonly stores: readonly EditorStore[];
    /** The theme families of the shop, which name the theme of each store view. */
    readonly families: readonly ThemeFamily[];
    /** The name of the part picked before the tab changed; null when none is. */
    readonly partName: string | null;
    /** Shows the picked part's settings again. */
    readonly onBackToPart: () => void;
    /** Changes where the menu is placed; null when the admin may not change the menu. */
    readonly onPlacement: ((placement: Placement) => void) | null;
}

const ID = 'mega-menu-placement';

/** The phrases of each place: what it is called and what it does. */
const PLACE_WORDS = Object.freeze({
    header: { label: 'editor.placement.header', text: 'editor.placement.headerText' },
    manual: { label: 'editor.placement.manual', text: 'editor.placement.manualText' },
} satisfies Record<Place, { readonly label: string; readonly text: string }>);

/** The help of a switch that is on, for each place. */
const SERVED_HELP = Object.freeze({
    header: 'editor.placement.inHeader',
    manual: 'editor.placement.byHand',
} satisfies Record<Place, string>);

/** How one store view's switch stands. */
interface StoreStanding {
    readonly on: boolean;
    readonly blocked: boolean;
    readonly help: string;
}

/**
 * A header another menu holds is offered to this one only where the draft asked for it already: publishing the draft
 * takes that header over, which the switch says, and switching it off leaves the header with the menu that holds it.
 */
function standingOf(
    t: Translator['t'], store: EditorStore, placement: Placement, asked: readonly number[], family: string
): StoreStanding {
    const holder = placement.place === 'header' ? store.heldBy : null;
    const on = placement.storeIds.includes(store.id);
    if (holder !== null) {
        return {
            on,
            blocked: !on && !asked.includes(store.id),
            help: t(on ? 'editor.placement.takes' : 'editor.placement.taken', family, holder.name),
        };
    }

    return { on, blocked: false, help: t(on ? SERVED_HELP[placement.place] : 'editor.placement.off', family) };
}

export function PlacementCard(props: PlacementCardProps): JSX.Element {
    const { t } = usePage().translator;
    const { placement, onPlacement } = props;
    // A switch turned off by mistake can be turned on again for as long as the card is open.
    const [asked] = useState(placement.storeIds);
    const familyOf = (code: string | null): string =>
        props.families.find((family) => family.code === code)?.label ?? '';
    const widget = `${ID}-widget`;

    return (
        <div class="mega-menu-editor__placement">
            {props.partName === null ? null : (
                <Button variant="link" icon="arrow_back" onClick={props.onBackToPart}>
                    {t('editor.tabs.backToPart', props.partName)}
                </Button>
            )}
            <Card flush icon="pin_drop" title={t('editor.placement.title')} subtitle={t('editor.placement.subtitle')}>
                <div class="mega-menu-form__section">
                    <h4 class="mega-menu-form__heading">{t('editor.placement.where')}</h4>
                    <RadioCards
                        name={`${ID}-place`}
                        label={t('editor.placement.where')}
                        value={placement.place}
                        options={PLACES.map((place) => ({
                            value: place,
                            label: t(PLACE_WORDS[place].label),
                            description: t(PLACE_WORDS[place].text),
                        }))}
                        disabled={onPlacement === null}
                        onChange={(value: string): void => {
                            const place = PLACES.find((one) => one === value);
                            if (place !== undefined) {
                                onPlacement?.(withPlace(placement, place));
                            }
                        }}
                    />
                    {placement.place === 'manual' ? (
                        <FieldRow helpPlacement="below"
                            controlId={widget}
                            label={t('editor.placement.widget')}
                            help={t('editor.placement.widgetHelp', props.menuCode)}
                            labelFor={false}
                        >
                            <div
                                class="mega-menu-editor__read"
                                id={widget}
                                aria-labelledby={`${widget}-label`}
                                aria-describedby={describedBy(widget, { help: true, error: false })}
                            >
                                <Icon name="widgets" size={18} />
                                <span>{t('editor.placement.widgetValue', props.menuCode)}</span>
                            </div>
                        </FieldRow>
                    ) : null}
                </div>
                <div class="mega-menu-form__section" role="group" aria-labelledby={`${ID}-views`} aria-describedby={`${ID}-note`}>
                    <h4 id={`${ID}-views`} class="mega-menu-form__heading">{t('editor.placement.storeViews')}</h4>
                    {props.stores.map((store) => {
                        const id = `${ID}-store-${String(store.id)}`;
                        const standing = standingOf(t, store, placement, asked, familyOf(store.family));

                        return (
                            <LabelledSwitch
                                key={store.id}
                                id={id}
                                checked={standing.on}
                                label={store.name}
                                help={standing.help}
                                disabled={standing.blocked || onPlacement === null}
                                onChange={(on): void => onPlacement?.(withStoreView(placement, store.id, on))}
                            />
                        );
                    })}
                    <div id={`${ID}-note`}>
                        <Notice icon="info" tone="info" muted>{t('editor.placement.note')}</Notice>
                    </div>
                </div>
            </Card>
        </div>
    );
}
