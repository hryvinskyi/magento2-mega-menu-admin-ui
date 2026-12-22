/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The row under the editor's header: the version on the screen, how it stands against what is live, what is live now
 * or when the campaign takes over, and the one store view the whole screen is looked at in.
 *
 * What the badge and the line say is worked out by the screen's application; this row only words it, so every kind of
 * badge and line has its phrase here and nowhere else. Every moment arrives worded by the server, in the shop's time.
 */
import type { JSX } from 'preact';
import { Badge, Icon, SelectInput, usePage, type BadgeVariant, type Translator } from '@hryvinskyi/admin-ui';
import type { Meanwhile, VersionBadge, VersionChoice, VersionLine, VersionSaying } from '../application/version-bar.ts';

/** A store view the screen can be looked at in. */
export interface LookedStore {
    readonly id: number;
    readonly name: string;
}

export interface VersionBarProps {
    /** The versions to choose from, in order. */
    readonly choices: readonly VersionChoice[];
    /** The version on the screen. */
    readonly opened: number;
    /** Opens another version. */
    readonly onOpen: (version: number) => void;
    readonly create?: (() => void) | undefined;
    /** Whether another version may not be opened now: while the screen reads one, or holds a change not saved yet. */
    readonly fixed: boolean;
    readonly comparing?: 'reading' | 'failed' | undefined;
    readonly badge: VersionBadge;
    readonly line: VersionLine;
    /** The store views the menu serves. */
    readonly stores: readonly LookedStore[];
    /** The store view the screen is looked at in; null when the menu serves none. */
    readonly lookingAt: number | null;
    readonly onLook: (storeId: number) => void;
    /** Whether the store view may not be changed now: while the screen reads the version. */
    readonly waiting: boolean;
}

const VERSION_ID = 'mega-menu-editor-version';
const STORE_ID = 'mega-menu-editor-store-view';

type Worded<T extends { readonly kind: string }> = {
    readonly [K in T['kind']]: (said: Extract<T, { readonly kind: K }>, words: Translator) => string;
};

type BadgeOf<K extends VersionBadge['kind']> = Extract<VersionBadge, { readonly kind: K }>;
type LineOf<K extends VersionLine['kind']> = Extract<VersionLine, { readonly kind: K }>;
type SayingOf<K extends VersionSaying['kind']> = Extract<VersionSaying, { readonly kind: K }>;

const BADGE_WORDS: Worded<VersionBadge> = {
    fresh: (_said, { t }) => t('editor.version.badge.fresh'),
    scheduled: (said, { t }) => t('editor.version.badge.scheduled', said.from, said.to),
    undated: (_said, { t }) => t('editor.version.badge.undated'),
    changed: (said, { tn }) => tn('editor.version.badge.changes', said.count),
    same: (_said, { t }) => t('editor.version.badge.same'),
};

const BADGE_VARIANTS: { readonly [K in VersionBadge['kind']]: BadgeVariant } = {
    fresh: 'neutral',
    scheduled: 'source',
    undated: 'source',
    changed: 'warn',
    same: 'on',
};

const MEANWHILE_WORDS: { readonly [K in Meanwhile['kind']]: string } = {
    theme: 'editor.version.line.fresh',
    menu: 'editor.version.line.freshHeld',
    nothing: 'editor.version.line.freshManual',
};

/** What a campaign changes in the regular menu, counted; one that changes nothing yet says so in words. */
const ownChanges = (key: string, changed: number, { t, tn }: Translator, ...dates: readonly string[]): string =>
    (changed === 0 ? t(key + '.none', changed, ...dates) : tn(key, changed, ...dates));

const LINE_WORDS: Worded<VersionLine> = {
    fresh: ({ meanwhile }, { t }) =>
        t(MEANWHILE_WORDS[meanwhile.kind], ...(meanwhile.kind === 'menu' ? [meanwhile.name] : [])),
    campaign: (said, words) => ownChanges(
        'editor.version.line.campaign',
        said.changed,
        words,
        said.from.day,
        said.from.time,
        said.to.day,
        said.to.time
    ),
    campaignUndated: (said, words) => ownChanges('editor.version.line.campaignUndated', said.changed, words),
    campaignWaits: (_said, { t }) => t('editor.version.line.campaignWaits'),
    live: (said, { t }) => t('editor.version.line.live', t('editor.version.regular'), said.since.date, said.since.time),
    liveToday: (said, { t }) => t('editor.version.line.liveToday', t('editor.version.regular'), said.since.time),
    liveThis: (said, { t }) => t(
        said.campaigns ? 'editor.version.line.liveThis' : 'editor.version.line.noCampaigns',
        said.since.date,
        said.since.time
    ),
    liveThisToday: (said, { t }) => t('editor.version.line.liveThisToday', said.since.time),
};

const CHOICE_WORDS: Worded<VersionSaying> = {
    fresh: (_said, { t }) => t('editor.version.fresh'),
    draft: (_said, { t }) => t('editor.version.draft'),
    campaign: (said, { t }) => (said.from === null
        ? t('editor.version.campaignUndated', said.name)
        : t('editor.version.campaignFrom', said.name, said.from)),
};

const badgeWords = <K extends VersionBadge['kind']>(said: BadgeOf<K>, words: Translator): string =>
    BADGE_WORDS[said.kind](said, words);

const lineWords = <K extends VersionLine['kind']>(said: LineOf<K>, words: Translator): string =>
    LINE_WORDS[said.kind](said, words);

const choiceWords = <K extends VersionSaying['kind']>(said: SayingOf<K>, words: Translator): string =>
    CHOICE_WORDS[said.kind](said, words);

export function VersionBar(props: VersionBarProps): JSX.Element {
    const { choices, opened, onOpen, fixed, badge, line, stores, lookingAt, onLook, waiting } = props;
    const { translator } = usePage();
    const { t } = translator;

    return (
        <>
            <label class="mega-menu-version__label" for={VERSION_ID}>
                <Icon name="layers" size={18} />
                {t('editor.version.label')}
            </label>
            <SelectInput
                id={VERSION_ID}
                strong
                width="auto"
                value={String(opened)}
                options={[...choices.map((choice) => ({
                    value: String(choice.id),
                    label: choiceWords(choice.saying, translator),
                })), ...(props.create ? [{ value: 'new', label: t('editor.campaign.new') }] : [])]}
                disabled={fixed}
                onChange={(value) => value === 'new' ? props.create?.() : onOpen(Number(value))}
            />
            {!props.comparing && <Badge variant={BADGE_VARIANTS[badge.kind]}>{badgeWords(badge, translator)}</Badge>}
            <span class="mega-menu-version__line">
                {!props.comparing && lineWords(line, translator)}
                {props.comparing === 'reading' && t('editor.comparison.reading')}
            </span>
            <span class="mega-menu-version__store">
                <label class="mega-menu-version__label" for={STORE_ID}>
                    <Icon name="language" size={18} />
                    {t('editor.version.storeView')}
                </label>
                <SelectInput
                    id={STORE_ID}
                    width="auto"
                    value={lookingAt === null ? '' : String(lookingAt)}
                    options={stores.map((store) => ({ value: String(store.id), label: store.name }))}
                    disabled={waiting}
                    onChange={(value) => onLook(Number(value))}
                />
            </span>
        </>
    );
}
