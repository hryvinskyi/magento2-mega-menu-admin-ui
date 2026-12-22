/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { useContext, useState } from 'preact/hooks';
import { FieldRow, Notice, SelectInput, TextArea, usePage } from '@hryvinskyi/admin-ui';
import { blockCategory } from '../domain/block-category.ts';
import type { Catalogue, CatalogueCategory } from '../domain/catalogue-rows.ts';
import type { CategoryUse } from '../domain/category-choices.ts';
import { becomesLinks } from '../domain/category-group.ts';
import { takesTheRest } from '../domain/group-categories.ts';
import { titleOf, withTitle } from '../domain/field-values.ts';
import { wholeCategoryLink } from '../domain/group-inspection.ts';
import { fieldOf, type FieldDescription } from '../domain/kind-descriptions.ts';
import { editableTitleKey } from '../domain/part-title.ts';
import { shownPictureOf } from '../domain/shown-picture.ts';
import { textOf, type StoredObject, type StoredValue } from '../domain/stored-values.ts';
import { RightNow, ValuesNow } from './BlockContents.tsx';
import { CategoryPicker } from './CategoryPicker.tsx';
import { GroupInspector } from './GroupInspector.tsx';
import { LinksInspector } from './LinksInspector.tsx';
import type { PartFormProps } from './PartForm.tsx';
import { PreviewTab } from './preview-selection.ts';
import { FieldControl } from './PartFormControls.tsx';
import { MoreSettings } from './MoreSettings.tsx';
import { ReadField, ReadText } from './PartFormRead.tsx';
import type { NestedProps } from './PartFormTypes.ts';
import { useTitleView } from './title-view.ts';

interface Props extends PartFormProps {
    readonly catalogue: Catalogue;
    readonly draw: (field: FieldDescription) => JSX.Element;
    readonly fields: readonly FieldDescription[];
}

type Options = Partial<Pick<NestedProps, 'control' | 'help' | 'descriptionsByValue' | 'value' | 'onChange' | 'placeholder'>> & {
    readonly choices?: FieldDescription['choices'];
};
type Control = (name: string, options?: Options) => JSX.Element | null;

/** The category a block is about: the one it is worked out from now, and the controls that choose it. */
interface Source {
    readonly resolved: StoredValue | undefined;
    readonly category: CatalogueCategory | undefined;
    readonly whole: boolean;
    readonly picker: JSX.Element | null;
    /** What the closed settings of a block inside tabs hold: a category of its own, and the tab to look at. */
    readonly beside: JSX.Element | null;
}

type Controls = Props & { readonly control: Control; readonly source: Source };

const layouts: ReadonlyMap<string, (props: Controls) => JSX.Element> = new Map([
    ['cats', Categories],
    ['products', Products],
    ['filter', Filter],
    ['banner', Banner],
    ['cms', Cms],
    ['links', Links],
]);

export const hasBlockLayout = (code: string) => layouts.has(code);

interface SourceField {
    readonly field: string;
    readonly label: string;
    readonly use: CategoryUse;
    /** Inside tabs the block follows the open one, and a category of its own is one of the closed settings. */
    readonly follows?: boolean;
}

/** Which field of a block names its category, and what is made from it. */
const SOURCES: ReadonlyMap<string, SourceField> = new Map<string, SourceField>([
    ['cats', { field: 'root', label: 'subcategories', use: 'group' }],
    ['products', { field: 'cat', label: 'from', use: 'products', follows: true }],
    ['filter', { field: 'cat', label: 'inCategory', use: 'page' }],
]);

function useSource(props: Props): Source {
    const { descriptions, parts, part, catalogue, onField, onEdit } = props;
    const { t } = usePage().translator;
    const preview = useContext(PreviewTab);
    const [local, chooseLocal] = useState<number | null>(null);
    const selected = preview ? preview.category ?? null : local;
    const select = preview?.select ?? chooseLocal;
    const about = SOURCES.get(part.kind);
    const value = about && part.values[about.field];
    const { category, resolved, tabs, byTab, whole } = blockCategory(descriptions, parts ?? [], part, catalogue, value, selected);
    if (!about) {
        return { resolved, category, whole, picker: null, beside: null };
    }
    const { field, follows } = about;
    const use = field === 'root' && !becomesLinks(descriptions, parts ?? [], part.id) ? 'barGroup' : about.use;
    const id = 'mega-menu-part-' + part.id + '-' + field;
    const label = t('editor.block.' + about.label);
    const tabHelp = category ? t('editor.block.inPreview', category.name) : t('editor.tree.tabs.now', 0);
    const help = byTab ? tabHelp : undefined;
    const choose = (next: StoredObject) => {
        if (onEdit && fieldOf(props.kind, 'ov')) {
            onEdit({ kind: 'fields', partId: part.id, values: { [field]: next, ov: [] } });
            return;
        }
        onField?.({ partId: part.id, field, value: next });
    };
    const chooser = (controlId: string, words: string | undefined): JSX.Element => (
        <CategoryPicker id={controlId} label={label} catalogue={catalogue} value={value} tabs={tabs} use={use}
            onChange={onField && choose} help={words} />
    );
    const followed = follows && byTab;

    return {
        resolved,
        category,
        whole,
        picker: followed ? (
            <FieldRow controlId={id} label={label} labelFor={false} helpPlacement="below" help={help}>
                <ReadField id={id} icon="sync" value={t('editor.block.tab')} />
            </FieldRow>
        ) : chooser(id, help),
        beside: !byTab || !onField ? null : (
            <>
                {followed && chooser(id + '-own', undefined)}
                {tabs && tabs.length > 1 && (
                    <FieldRow controlId={id + '-tab'} label={t('editor.block.previewTab')}>
                        <SelectInput id={id + '-tab'} width="full" value={String(category?.id)}
                            options={tabs.map((tab) => ({ value: String(tab.id), label: tab.name }))}
                            onChange={(key) => select(Number(key))} />
                    </FieldRow>
                )}
            </>
        ),
    };
}

/** The heading a block prints over itself, or none. */
function BlockHeading({ control }: Pick<Controls, 'control'>): JSX.Element | null {
    const { t } = usePage().translator;

    return control('t', { placeholder: t('editor.form.none') });
}

function Links(props: Controls): JSX.Element {
    return <><BlockHeading {...props} /><LinksInspector {...props} /></>;
}

function Products(props: Controls): JSX.Element {
    const { part, control } = props;
    const { t } = usePage().translator;
    const source = textOf(part.values, 'src');
    const count = Number(part.values['n']);
    const { category, whole, picker } = props.source;
    const choices = [1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }));

    return (
        <>
            <BlockHeading {...props} />
            {control('src', { control: 'cards', descriptionsByValue: {
                new: t('editor.block.new'), sale: t('editor.block.sale'), best: t('editor.block.best'),
            } })}
            {picker}
            {control('n', { control: 'segments', value: String(count), choices,
                onChange: (value) => props.onField?.({ partId: part.id, field: 'n', value: Number(value) }) })}
            <RightNow source={source} count={count} categoryId={whole ? null : category?.id} />
        </>
    );
}

function display(props: Controls): JSX.Element | null {
    const { part, control, onEdit } = props;
    const { t } = usePage().translator;
    const options = fieldOf(props.kind, 'show')?.choices ?? [];
    const choices = options.flatMap((choice) => {
        if (choice.value === 'links') {
            return [choice, { value: 'count', label: t('editor.block.counts') }];
        }

        return [choice.value === 'tiles' ? { ...choice, label: t('editor.block.tiles') } : choice];
    });
    const show = textOf(part.values, 'show') ?? 'links';
    const value = show === 'links' && part.values['count'] ? 'count' : show;

    return control('show', { control: 'segments', value, choices,
        help: value === 'tiles' ? t('editor.block.tileHelp') : undefined,
        onChange: (next) => onEdit?.({ kind: 'fields', partId: part.id,
            values: { show: next === 'count' ? 'links' : next, count: next === 'count' } }) });
}

function Filter(props: Controls): JSX.Element {
    const { control, part, catalogue, onEdit } = props;
    const { picker, category } = props.source;
    const choices = (catalogue.attributes ?? []).map(({ code, label }) => ({ value: code, label }));

    return (
        <>
            <BlockHeading {...props} />
            {control('attr', { choices,
                onChange: (attr) => onEdit?.({ kind: 'fields', partId: part.id,
                    values: { attr, show: attr === 'color' ? 'swatches' : 'links' } }) })}
            {picker}
            {display(props)}
            <ValuesNow attribute={textOf(part.values, 'attr')} category={category} />
        </>
    );
}

function Cms(props: Controls): JSX.Element {
    const { t } = usePage().translator;
    const choices = (props.catalogue.blocks ?? []).map(({ identifier, title }) =>
        ({ value: identifier, label: title + ' (' + identifier + ')' }));

    return (
        <>
            {props.control('ident', { choices })}
            <Notice tone="info" muted>{t('editor.block.cms')}</Notice>
        </>
    );
}

function Banner({ control, kind, part, onField }: Controls): JSX.Element {
    const { t } = usePage().translator;
    const held = part.values['alt'];
    const view = editableTitleKey(useTitleView(), held);
    const alt = titleOf(held, view);
    const shared = titleOf(held, '*');
    const missing = !(alt || shared).trim();
    const id = 'mega-menu-part-' + part.id + '-alt';
    const none = t('editor.form.none');

    return (
        <>
            {control('img', { control: 'pictureFile' })}
            <FieldRow controlId={id} label={t('editor.block.alt')} helpPlacement="below" labelFor={onField !== null}
                help={missing ? undefined : fieldOf(kind, 'alt')?.help}>
                {onField ? (
                    <TextArea id={id} rows={2} placeholder={view !== '*' && shared || t('editor.block.describe')}
                        value={alt} invalid={missing}
                        onInput={(text) => onField({ partId: part.id, field: 'alt', value: withTitle(held, view, text) })} />
                ) : <ReadText id={id} text={alt || shared || t('editor.form.none')} />}
                {missing && <span role="alert" class="hui-field__error">{t('editor.block.missing')}</span>}
            </FieldRow>
            {control('kicker', { placeholder: none })}
            {control('t')}
            {control('cta', { placeholder: none })}
            {control('link', { control: 'destination' })}
        </>
    );
}

function Categories(props: Controls): JSX.Element {
    const { t } = usePage().translator;
    const { control, part, parts, descriptions, catalogue } = props;
    const { picker, category, resolved } = props.source;
    const whole = wholeCategoryLink(catalogue, category);
    const block = becomesLinks(descriptions, parts ?? [], part.id);
    const labels: ReadonlyMap<string, string> = new Map([
        ['pos', t('editor.block.order')], ['name', t('editor.block.name')], ['count', t('editor.block.most')],
    ]);
    const choices = fieldOf(props.kind, 'sort')?.choices.map((one) => ({ ...one, label: labels.get(one.value) ?? one.label })) ?? [];

    return (
        <>
            <div class="mega-menu-form__section">
                <h4 class="mega-menu-form__heading">{props.fields[0]?.group || props.kind.label}</h4>
                {picker}
                {block && <BlockHeading {...props} />}
                {control('sort', { control: 'segments', value: part.values['sort'] ?? 'pos', choices })}
                {block ? display(props) : levels(props)}
                {control('hideEmpty', { control: 'highlight' })}
                {block && control('viewAll', { control: 'highlight',
                    help: part.values['viewAll'] && whole !== null ? t('editor.block.all', whole) : undefined })}
            </div>
            <GroupInspector {...props} root={resolved} category={category} />
        </>
    );
}

function levels(props: Controls): JSX.Element | null {
    const { t } = usePage().translator;
    const depth = props.part.values['depth'] ?? 1;

    return props.control('depth', { control: 'segments', value: String(depth),
        choices: [{ value: '1', label: t('editor.block.one') }, { value: '2', label: t('editor.block.two') }],
        help: depth === 2 ? t('editor.block.levels') : undefined,
        onChange: (value) => props.onField?.({ partId: props.part.id, field: 'depth', value: Number(value) }) });
}

const labels = new Map([
    ['filter.attr', 'attribute'], ['cms.ident', 'block'],
    ['products.src', 'which'], ['banner.kicker', 'small'], ['banner.cta', 'button'],
    ['cats.hideEmpty', 'hideEmpty'], ['cats.viewAll', 'viewAll'],
]);

const owned: ReadonlyMap<string, readonly string[]> = new Map([
    ['products', ['t', 'src', 'cat', 'n']], ['banner', ['img', 'alt', 'kicker', 't', 'cta', 'link']],
    ['filter', ['t', 'attr', 'cat', 'show', 'count']], ['links', ['t']], ['cms', ['ident']],
]);

/** When and where a part is shown, which its inspector says in a section of its own. */
const DISPLAY: readonly string[] = ['hide', 'cond'];

export function PartFormBlocks(props: Props): JSX.Element {
    const { t } = usePage().translator;
    const { part, kind, descriptions, onField, fields } = props;
    const Layout = layouts.get(kind.code);
    const source = useSource(props);
    const block = becomesLinks(descriptions, props.parts ?? [], part.id);
    const supplied = owned.get(kind.code) ?? ['root', 'sort', 'hideEmpty', 'ov', ...(block ? ['t', 'show', 'count', 'viewAll'] : ['depth'])];
    const extras = fields.filter((field) => !supplied.includes(field.name) && !DISPLAY.includes(field.name));
    // A group of what the items of the bar leave is always there, on every screen: it is where a new category lands.
    const common = takesTheRest(descriptions, props.parts ?? [], part) ? [] : fields.filter((field) => DISPLAY.includes(field.name));
    const dimensions = kind.code === 'banner' && shownPictureOf(part.values['img']) !== null;
    const control: Control = (name, { choices, ...options } = {}) => {
        const field = fieldOf(kind, name);
        if (!field) {
            return null;
        }
        const label = labels.get(kind.code + '.' + name);
        const shown: FieldDescription = choices ? { ...field, choices, type: 'choice' } : field;

        return <FieldControl key={name} descriptions={descriptions} value={part.values[name]} readOnly={!onField}
            id={'mega-menu-part-' + part.id + '-' + name} onChange={(value: StoredValue) => onField?.({ partId: part.id, field: name, value })}
            {...options} field={{ ...shown, required: false, label: label ? t('editor.block.' + label) : shown.label }} />;
    };
    const drawn: Controls = { ...props, control, source };
    const extra = (field: FieldDescription): JSX.Element | null => {
        if (field.name === 'depth') {
            return levels(drawn);
        }

        return field.name === 't' ? <BlockHeading key="t" control={control} /> : props.draw(field);
    };
    const heading = fields[0]?.group || kind.label;
    const layout = Layout && <Layout {...drawn} />;

    return (
        <div class="mega-menu-editor__fields">
            {kind.code === 'cats' ? layout : (
                <div class="mega-menu-form__section">
                    <h4 class="mega-menu-form__heading">{heading}</h4>
                    {layout}
                </div>
            )}
            {common.length > 0 && <div class="mega-menu-form__section">
                <h4 class="mega-menu-form__heading">{common[0]?.group}</h4>
                {common.map(props.draw)}
            </div>}
            {props.children}
            <MoreSettings id={part.id}>
                {source.beside}
                {dimensions && control('img', { control: 'pictureSize' })}
                {extras.map(extra)}
            </MoreSettings>
        </div>
    );
}
