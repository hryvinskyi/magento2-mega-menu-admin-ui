/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The card "Design of the menu": what every part starts from, in five groups — the bar, the accent, opening, phones
 * and weight. Each control writes its own key of the Design and leaves every other key as it was read.
 *
 * Where the bar starts is chosen per theme family, among the family's breakpoints from 768 to 1280 px, the family's
 * own among them; choosing the family's own leaves the family out of the Design, which is how a Design follows its
 * theme. One field is drawn for each family the menu's store views use, each named by its family when there are two.
 *
 * The accent is a named colour, the theme's own, or a hex value typed. What is typed is kept as typed and applied only
 * once it is a colour, so a half-typed value never becomes the menu's; an empty one is the theme's own accent. Under
 * it a note reads the contrast of the accent on the bar of the theme, and turns into an error once text of a menu's
 * size can no longer be read there; with two families it reads the lower of the two.
 *
 * When a panel's pictures load, and when the submenus themselves reach the page, is left to the store's settings until a
 * person chooses: the store's choice is shown as chosen, and choosing writes it into the Design.
 *
 * An admin who may only look sees every control and can change none.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import {
    Card,
    describedBy,
    FieldRow,
    fieldIds,
    localeTag,
    Notice,
    SegmentedControl,
    TextInput,
    useKit,
    usePage,
    type SegmentOption,
    type Translator,
} from '@hryvinskyi/admin-ui';
import { DESIGN_CHOICES } from '../../shared/design-in-words.ts';
import type { AccentSwatch, PictureMoment, SubmenuMoment } from '../adapters/editor-document.ts';
import { contrastRatio, readable } from '../domain/contrast.ts';
import { hexColour } from '../domain/hex.ts';
import {
    ALIGNMENTS,
    ANIMATIONS,
    barFromOf,
    PHONE_SUBMENUS,
    TRIGGERS,
    withBarFrom,
    withChoice,
    type DesignChoice,
    type MenuDesign,
} from '../domain/menu-design.ts';
import { barBreakpoints, type ThemeFamily } from '../domain/theme-family.ts';
import { LabelledSwitch } from './LabelledSwitch.tsx';

export interface MenuDesignCardProps {
    readonly design: MenuDesign;
    /** The theme families the menu's store views use, in the shop's order. */
    readonly families: readonly ThemeFamily[];
    /** The shop's named accents. */
    readonly swatches: readonly AccentSwatch[];
    /** When the store loads a panel's pictures, which a Design that leaves it to the store follows. */
    readonly pictureLoading: PictureMoment;
    /** When the store's submenus reach the page, which a Design that leaves it to the store follows. */
    readonly submenuLoading: SubmenuMoment;
    /** Changes the Design; null when the admin may not change the menu. */
    readonly onDesign: ((design: MenuDesign) => void) | null;
}

/** The phrase of each choice a segmented control offers. */
const WORDS = DESIGN_CHOICES satisfies {
    readonly align: Record<MenuDesign['align'], string>;
    readonly trigger: Record<MenuDesign['trigger'], string>;
    readonly anim: Record<MenuDesign['anim'], string>;
    readonly mobile: Record<MenuDesign['mobile'], string>;
    readonly images: Record<PictureMoment, string>;
    readonly submenus: Record<SubmenuMoment, string>;
    readonly caps: Record<'caps' | 'asTyped', string>;
};

/** The help under what opens a submenu, for each choice. */
const TRIGGER_HELP = Object.freeze({
    hover: 'editor.design.hoverHelp',
    click: 'editor.design.clickHelp',
} satisfies Record<MenuDesign['trigger'], string>);

const PICTURE_MOMENTS: readonly PictureMoment[] = ['open', 'page'];

const SUBMENU_MOMENTS: readonly SubmenuMoment[] = ['page', 'needed'];

const LETTERS = ['caps', 'asTyped'] as const;

const ID = 'mega-menu-design';

/** The options of a segmented control, each worded by its own phrase. */
const optionsOf = <V extends string>(t: Translator['t'], values: readonly V[], words: Readonly<Record<V, string>>):
    readonly SegmentOption[] => values.map((value) => ({ value, label: t(words[value]) }));

/** The choice of `values` a control answered with; nothing for a value it does not offer. */
const chosenOf = <V extends string>(values: readonly V[], value: string): V | undefined =>
    values.find((one) => one === value);

interface ChoiceFieldProps<V extends string> {
    readonly id: string;
    readonly label: string;
    readonly help?: string | undefined;
    readonly value: V;
    readonly values: readonly V[];
    readonly words: Readonly<Record<V, string>>;
    readonly onChoose: ((value: V) => void) | null;
}

/** A field of the Design that is one choice among a few, drawn as a segmented control. */
function ChoiceField<V extends string>(props: ChoiceFieldProps<V>): JSX.Element {
    const { t } = usePage().translator;
    const { onChoose, values } = props;

    return (
        <FieldRow helpPlacement="below" controlId={props.id} label={props.label} help={props.help} labelFor={false}>
            <SegmentedControl
                label={props.label}
                value={props.value}
                options={optionsOf(t, values, props.words)}
                disabled={onChoose === null}
                describedBy={describedBy(props.id, { help: props.help !== undefined, error: false })}
                onChange={(value: string): void => {
                    const chosen = chosenOf(values, value);
                    if (chosen !== undefined && onChoose !== null) {
                        onChoose(chosen);
                    }
                }}
            />
        </FieldRow>
    );
}

interface BarFromFieldProps {
    readonly design: MenuDesign;
    readonly family: ThemeFamily;
    /** Whether the menu's store views use more than one family, so each field names its own. */
    readonly named: boolean;
    readonly onDesign: ((design: MenuDesign) => void) | null;
}

/** Where the bar starts for one theme family. */
function BarFromField({ design, family, named, onDesign }: BarFromFieldProps): JSX.Element {
    const { t } = usePage().translator;
    const id = `${ID}-from-${family.code}`;
    const label = named ? t('editor.design.barFromFamily', family.label) : t('editor.design.barFrom');

    return (
        <FieldRow helpPlacement="below"
            controlId={id}
            label={label}
            help={t('editor.design.barFromHelp', family.barFrom, family.label)}
            labelFor={false}
        >
            <SegmentedControl
                label={label}
                value={barFromOf(design, family)}
                options={barBreakpoints(family).map((point) => ({
                    value: point.name,
                    label: t('editor.design.breakpoint', point.name, String(point.width)),
                }))}
                disabled={onDesign === null}
                describedBy={describedBy(id, { help: true, error: false })}
                onChange={(breakpoint: string): void => onDesign?.(withBarFrom(design, family, breakpoint))}
            />
        </FieldRow>
    );
}

interface AccentFieldProps {
    readonly design: MenuDesign;
    readonly families: readonly ThemeFamily[];
    readonly swatches: readonly AccentSwatch[];
    readonly onDesign: ((design: MenuDesign) => void) | null;
}

/** The accent: the theme's own, a named one, or one typed as a hex value; and the note on its contrast. */
function AccentField({ design, families, swatches, onDesign }: AccentFieldProps): JSX.Element {
    const { t } = usePage().translator;
    const { locale } = useKit();
    // What is in the box as typed; null while it shows the Design's own accent.
    const [typed, setTyped] = useState<string | null>(null);
    const id = `${ID}-accent`;
    const shown = typed ?? design.hl;
    const invalid = shown !== '' && hexColour(shown) === null;
    const themeAccent = families[0]?.colours.accent ?? '';
    const named: readonly AccentSwatch[] = [{ name: t('editor.design.themeAccent'), value: '' }, ...swatches];
    const accent = (hl: string): void => onDesign?.(withChoice(design, 'hl', hl));
    const ratios = families.map((family) => contrastRatio(design.hl === '' ? family.colours.accent : design.hl, family.colours.bar));
    const ratio = ratios.length === 0 ? null : Math.min(...ratios);
    const oneDecimal = new Intl.NumberFormat(localeTag(locale), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    return (
        <>
            <FieldRow helpPlacement="below"
                controlId={id}
                label={t('editor.design.accentField')}
                help={shown === '' ? t('editor.design.accentEmpty') : undefined}
                problems={invalid ? [t('editor.design.accentInvalid')] : []}
            >
                <div
                    class="mega-menu-editor__swatches"
                    role="group"
                    aria-labelledby={fieldIds(id).label}
                    aria-describedby={ratio === null ? undefined : `${id}-contrast`}
                >
                    {named.map((swatch) => (
                        <button
                            key={swatch.name}
                            type="button"
                            class="mega-menu-editor__swatch"
                            aria-label={swatch.name}
                            title={swatch.name}
                            aria-pressed={design.hl === swatch.value}
                            disabled={onDesign === null}
                            style={{ backgroundColor: swatch.value === '' ? themeAccent : swatch.value }}
                            onClick={(): void => {
                                setTyped(null);
                                accent(swatch.value);
                            }}
                        />
                    ))}
                    <TextInput
                        id={id}
                        value={shown}
                        label={t('editor.design.accentHex')}
                        placeholder={themeAccent}
                        width="full"
                        mono
                        invalid={invalid}
                        disabled={onDesign === null}
                        describedBy={describedBy(id, { help: shown === '', error: invalid })}
                        onInput={(text: string): void => {
                            setTyped(text);
                            const colour = text === '' ? '' : hexColour(text);
                            if (colour !== null) {
                                accent(colour);
                            }
                        }}
                    />
                </div>
            </FieldRow>
            {ratio === null ? null : (
                <div id={`${id}-contrast`}>
                    {readable(ratio)
                        ? <Notice icon="contrast" tone="info" muted>{t('editor.design.contrastOk', oneDecimal.format(ratio))}</Notice>
                        : <Notice icon="contrast" tone="error">{t('editor.design.contrastLow', oneDecimal.format(ratio))}</Notice>}
                </div>
            )}
        </>
    );
}

export function MenuDesignCard(props: MenuDesignCardProps): JSX.Element {
    const { t } = usePage().translator;
    const { design, families, onDesign } = props;
    const choose = <K extends DesignChoice>(key: K) => onDesign === null
        ? null
        : (value: MenuDesign[K]): void => onDesign(withChoice(design, key, value));
    const heading = (key: string): JSX.Element => <h4 class="mega-menu-form__heading">{t(key)}</h4>;
    const caps = choose('caps');
    const submenus = design.submenus === '' ? props.submenuLoading : design.submenus;

    return (
        <Card flush icon="palette" title={t('editor.design.title')} subtitle={t('editor.design.subtitle')}>
            <div class="mega-menu-form__section">
                {heading('editor.design.bar')}
                {families.map((family) => (
                    <BarFromField
                        key={family.code}
                        design={design}
                        family={family}
                        named={families.length > 1}
                        onDesign={onDesign}
                    />
                ))}
                <ChoiceField
                    id={`${ID}-align`}
                    label={t('editor.design.align')}
                    value={design.align}
                    values={ALIGNMENTS}
                    words={WORDS.align}
                    onChoose={choose('align')}
                />
                <ChoiceField
                    id={`${ID}-caps`}
                    label={t('editor.design.letters')}
                    help={t('editor.design.lettersHelp')}
                    value={design.caps ? 'caps' : 'asTyped'}
                    values={LETTERS}
                    words={WORDS.caps}
                    onChoose={caps === null ? null : (value): void => caps(value === 'caps')}
                />
            </div>
            <div class="mega-menu-form__section">
                {heading('editor.design.accent')}
                <AccentField design={design} families={families} swatches={props.swatches} onDesign={onDesign} />
            </div>
            <div class="mega-menu-form__section">
                {heading('editor.design.opening')}
                <ChoiceField
                    id={`${ID}-trigger`}
                    label={t('editor.design.trigger')}
                    help={t(TRIGGER_HELP[design.trigger])}
                    value={design.trigger}
                    values={TRIGGERS}
                    words={WORDS.trigger}
                    onChoose={choose('trigger')}
                />
                <ChoiceField
                    id={`${ID}-anim`}
                    label={t('editor.design.animation')}
                    help={t('editor.design.animationHelp')}
                    value={design.anim}
                    values={ANIMATIONS}
                    words={WORDS.anim}
                    onChoose={choose('anim')}
                />
            </div>
            <div class="mega-menu-form__section">
                {heading('editor.design.phones')}
                <ChoiceField
                    id={`${ID}-mobile`}
                    label={t('editor.design.mobile')}
                    value={design.mobile}
                    values={PHONE_SUBMENUS}
                    words={WORDS.mobile}
                    onChoose={choose('mobile')}
                />
                <LabelledSwitch
                    id={`${ID}-bottom`}
                    label={t('editor.design.bottom')}
                    help={t('editor.design.bottomHelp')}
                    checked={design.bottom}
                    disabled={onDesign === null}
                    onChange={(on: boolean): void => onDesign?.(withChoice(design, 'bottom', on))}
                />
            </div>
            <div class="mega-menu-form__section">
                {heading('editor.design.weight')}
                <ChoiceField
                    id={`${ID}-images`}
                    label={t('editor.design.pictures')}
                    help={submenus === 'page' ? t('editor.design.picturesHelp') : undefined}
                    value={design.images === '' ? props.pictureLoading : design.images}
                    values={PICTURE_MOMENTS}
                    words={WORDS.images}
                    onChoose={choose('images')}
                />
                <ChoiceField
                    id={`${ID}-submenus`}
                    label={t('editor.design.submenus')}
                    help={submenus === 'needed' ? t('editor.design.submenusNeededHelp') : undefined}
                    value={submenus}
                    values={SUBMENU_MOMENTS}
                    words={WORDS.submenus}
                    onChoose={choose('submenus')}
                />
            </div>
        </Card>
    );
}
