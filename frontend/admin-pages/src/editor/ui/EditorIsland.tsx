/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor of one menu: the module's frame, headed by the menu's name, the row that chooses the version on the screen
 * and the store view it is looked at in, what the screen says about the saving, and the two columns it is made of —
 * the menu's own column, whose tabs hold the menu's items, its Design and its placement, and the live preview
 * beside it.
 *
 * Which pane the menu's column holds is `LeftColumn`'s to read; this file hands it every pane and says what each way
 * back does. Choosing a part is the screen's selection and nothing more, so a part chosen in the tree, in the form
 * or by a click in the preview all open the same pane, and which tab that leaves open is the draft's own rule.
 *
 * The publish drawer compares what would go live — the draft the shop has stored — with what is live now, which the
 * page's document says and a publish this screen made replaces; and it names the headers the last accepted save said
 * a publish would take, which follow a change of the placement, else those the page opened with.
 *
 * Which store view the screen is looked at in is the screen's own and not a pane's, and it is chosen once, in the row
 * under the header: the preview is drawn for it, a title is typed for it, the tree names parts as it reads them and
 * marks those it shows the default title of, and the adding searches the shop in it, so a person reading one shop's
 * catalogue adds that shop's categories.
 *
 * Each opened version owns its editor session. Only the regular draft autosaves.
 *
 * The screen opens on neither a tree nor an empty one: the page's document says which menu is open, the version is
 * read through its own endpoint, and until it answers the screen stands as a skeleton of its two columns. A version
 * that could not be read is its own state, with the storefront left alone and the reading offered again.
 *
 * An admin who may see the menu but not change it is told so and shown the menu whole: nothing that changes it is
 * offered, and the panes are handed nothing to change it with. Publishing is a rule of its own, so the header offers
 * it to whoever may publish and to nobody else, whether or not they may change the menu. The endpoints ask the same
 * permissions again; this is the screen alone.
 *
 * A part's display rule is read as a sentence in its form and on its row of the tree, and edited in a drawer over the
 * screen; what a rule may say is read once for the editor, and the form reaches it through the screen's context.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import {
    addressOf,
    CardState,
    createPageTranslator,
    MessageStrip,
    Notice,
    PageMain,
    PageProvider,
    PageShell,
    type PageTrail,
    useKit,
    usePage,
    type Logger,
    type ModuleShell,
    type StoreView,
} from '@hryvinskyi/admin-ui';
import type { FromThePreview, PreviewMode } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import type { PreviewFrames, PreviewMessages } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import { pagesIn, type EditorDocument, type EditorFacts, type LiveMenu } from '../adapters/editor-document.ts';
import type { Clock, Timers } from '../application/autosave.ts';
import { changedSettings, draftOf, selectedPart, unsaved, type DraftOnScreen } from '../application/editor-state.ts';
import type {
    BlockReading,
    CatalogueListing,
    ChangeCounting,
    DraftLoading,
    DraftSaving, Campaigns, CancelPublish, PublishAsking,
    GroupConverting,
    GroupViewing,
    MenuPublishing,
    IconFinding,
    PictureChoosing,
    PictureFiles,
    ThingSearching,
} from '../application/ports.ts';
import type { DisplayRulePorts } from '../application/display-rules.ts';
import { chosenPreview } from '../application/preview.ts';
import { badgeOf, lineOf, versionChoices, type Meanwhile, type VersionStanding } from '../application/version-bar.ts';
import type { PreviewAddressing, RuleSeeing } from '../application/view-as.ts';
import { partKind, submenuShape, type Descriptions } from '../domain/kind-descriptions.ts';
import { NOTHING_LINKED, type LinkedThings } from '../domain/linked-things.ts';
import { publishedMessage, servedNames } from '../../shared/domain/publication.ts';
import { campaignsAhead, shopTime } from '../../shared/scheduling.ts';
import { useSwitch, useVersions, useVersionWrite, type Versions } from './use-versions.ts';
import { CreateCampaign, ConfirmVersion } from './VersionDialogs.tsx';
import { wordingOf } from '../domain/part-title.ts';
import { PHONE } from '../domain/column-widths.ts';
import { locate } from '../domain/tree.ts';
import type { Place } from '../domain/placement.ts';
import { dayLooked } from '../domain/view-as.ts';
import type { LiveControls } from './use-preview.ts';
import type { Checking } from '../application/checks.ts';
import { ChecksCard } from './ChecksCard.tsx';
import type { CheckRoutes } from './check-words.ts';
import { useChecks } from './use-checks.ts';
import { PreviewTab, usePreviewSelection } from './preview-selection.ts';
import { PreviewToolbar, screenMarking } from './PreviewToolbar.tsx';
import { chosenScreens, inspectorScreens, screenWidth } from '../domain/preview-frame.ts';
import { familiesInUse } from '../domain/theme-family.ts';
import { AdditionsPane } from './AdditionsPane.tsx';
import { CategoryGroupRegion } from './CategoryGroupRegion.tsx';
import { CatalogueProvider } from './CatalogueProvider.tsx';
import { EditorSkeleton } from './EditorSkeleton.tsx';
import { HeaderActions } from './HeaderActions.tsx';
import { EditorStrips } from './EditorStrips.tsx';
import { FormRegion } from './FormRegion.tsx';
import { HiddenNotice } from './HiddenNotice.tsx';
import { LeftColumn, type Adding } from './LeftColumn.tsx';
import { LinkedNamingContext, useLinkedNaming, type LinkedNaming } from './linked-naming.ts';
import { PicturePortsContext, type PicturePorts } from './picture-ports.ts';
import { IconPortsContext, type IconPorts } from './icon-ports.ts';
import { MenuDesignCard } from './MenuDesignCard.tsx';
import { PartDesignForm } from './PartDesignForm.tsx';
import { PartDesignPane } from './PartDesignPane.tsx';
import { PartDesignRow } from './PartDesignRow.tsx';
import { ownDesignMarking } from './own-design-marking.ts';
import { PlacementCard } from './PlacementCard.tsx';
import { previewNote } from './preview-note.ts';
import { PreviewRegion } from './PreviewRegion.tsx';
import { PublishDrawer } from './PublishDrawer.tsx';
import { refusedPlace } from './refused-place.ts';
import { RegularMenuOnly } from './RegularMenuOnly.tsx';
import { RuleDrawer } from './RuleDrawer.tsx';
import { ruleMarking } from './rule-marks.ts';
import { sentenceWords } from './rule-words.ts';
import { TitleViewContext, type ViewedWording } from './title-view.ts';
import { partName } from './tree-layout.ts';
import type { PartMarking } from './tree-marks.ts';
import { TreeRegion } from './TreeRegion.tsx';
import { DisplayRulesContext, useDisplayRules, type DisplayRules } from './use-display-rules.ts';
import { untranslatedMarking } from './untranslated-marking.ts';
import { useEditor, type EditorPorts } from './use-editor.ts';
import { StandingStrips } from './StandingStrips.tsx';
import { useAsking } from './use-asking.ts';
import { useDismissals } from './use-dismissals.ts';
import { usePublishing } from './use-publishing.ts';
import { useStoredFirst } from './use-stored-first.ts';
import { UndoStrip } from './UndoStrip.tsx';
import { useViewAs } from './use-view-as.ts';
import { hiddenMarking } from './view-as-marking.ts';
import { VersionBar, type LookedStore } from './VersionBar.tsx';
import { ViewAsRow } from './ViewAsRow.tsx';
import type { GroupPorts } from './use-category-group.ts';

export interface EditorIslandProps {
    readonly document: EditorDocument;
    readonly onSelectionChange?: (store: number, version: number) => void;
    readonly loading: DraftLoading;
    readonly saving: DraftSaving;
    readonly campaigns?: Campaigns | undefined;
    readonly cancelPublish?: CancelPublish | undefined;
    /** Makes the stored draft live, for an admin whose role may publish. */
    readonly publishing: MenuPublishing;
    /** Asks for that, for an admin who may change the menu and not publish it. */
    readonly asking: PublishAsking;
    /** Counts the changes of a version against what is live. */
    readonly counting: ChangeCounting;
    /** Looks for what the shop has to link to, for the drawer that adds to the menu. */
    readonly searching: ThingSearching;
    readonly blocks?: BlockReading | undefined;
    /** Lists the shop's categories and pages before anything is typed; nothing where the page carries no such address. */
    readonly catalogue?: CatalogueListing | null | undefined;
    /** Reads what a category group of the menu holds; nothing when the page carries no such address. */
    readonly viewingGroups?: GroupViewing | null | undefined;
    /** Works out the links a category group becomes; nothing when the page carries no such address. */
    readonly convertingGroups?: GroupConverting | null | undefined;
    /** Reads what a preview frame shows once it has loaded. */
    readonly frames: PreviewFrames;
    readonly keeping?: LiveControls['keeping'] | undefined;
    readonly checking?: Checking | undefined;
    readonly onDrawn?: LiveControls['onDrawn'];
    /** The messages posted to the page, which is how the render in the preview speaks to the screen. */
    readonly messages?: PreviewMessages | null | undefined;
    /** Signs the address of the preview for a visit; nothing when the page carries no such address. */
    readonly addressing?: PreviewAddressing | null | undefined;
    /** Says who sees a part with a rule; nothing when the page carries no such address. */
    readonly seeing?: RuleSeeing | null | undefined;
    /** Reads what a display rule may say and loads the builder it is edited in; nothing offers no rule editing. */
    readonly rules?: DisplayRulePorts | null | undefined;
    /** Chooses a picture in the media gallery; nothing for an admin whose role has none. */
    readonly pictures?: PictureChoosing | null | undefined;
    /** Reads what a picture of the media gallery is; nothing where the page carries no such address. */
    readonly pictureFiles?: PictureFiles | null | undefined;
    /** Finds icons in the sets the shop offers; nothing where the page carries no such address. */
    readonly icons?: IconFinding | null | undefined;
    readonly timers: Timers;
    readonly clock: Clock;
    readonly logger: Logger;
}

interface EditorScreenProps {
    readonly session: Versions;
    readonly viewAs: ReturnType<typeof useViewAs>;
    readonly mode: PreviewMode;
    readonly changeMode: (mode: PreviewMode) => void;
    readonly cancelPublish: CancelPublish | undefined;
    readonly shell: ModuleShell;
    /** The address of the menu's page of versions. */
    readonly versions: string;
    readonly facts: EditorFacts;
    readonly ports: EditorPorts;
    readonly stores: readonly StoreView[];
    readonly publishing: MenuPublishing;
    readonly asking: PublishAsking;
    readonly searching: ThingSearching;
    readonly blocks: BlockReading | undefined;
    readonly catalogue: CatalogueListing | null;
    readonly viewingGroups: GroupViewing | null;
    readonly convertingGroups: GroupConverting | null;
    readonly frames: PreviewFrames;
    readonly keeping?: LiveControls['keeping'] | undefined;
    readonly checking: Checking | undefined;
    readonly onDrawn?: LiveControls['onDrawn'];
    readonly messages: PreviewMessages | null;
    readonly addressing: PreviewAddressing | null;
    readonly seeing: RuleSeeing | null;
    readonly rules: DisplayRulePorts | null;
    readonly pictures: PictureChoosing | null;
    readonly pictureFiles: PictureFiles | null;
    readonly icons: IconFinding | null;
    readonly logger: Logger;
}

/** What goes live with a publish of the draft the shop has stored. */
const goingLive = (draft: DraftOnScreen): LiveMenu => ({ design: draft.savedDesign, placement: draft.savedPlacement });

/** What a kind of part, or a shape of submenu, is called; its own code when the shop describes neither. */
const labelled = (descriptions: Descriptions) => (code: string): string =>
    partKind(descriptions, code)?.label ?? submenuShape(descriptions, code)?.label ?? code;

/** The way back from the editor: the module's tab the menu is listed on. */
const trailOf = (shell: ModuleShell): PageTrail | undefined => {
    const tab = shell.nav.find((one) => one.current);

    return tab === undefined ? undefined : { label: tab.label, href: tab.url };
};

/** What shows where the menu will stand in the store view looked at, while nothing of it is live. */
function meanwhileAt(place: Place, stores: EditorFacts['stores'], storeId: number | null): Meanwhile {
    if (place !== 'header') {
        return { kind: 'nothing' };
    }
    const holder = stores.find((store) => store.id === storeId)?.heldBy ?? null;

    return holder === null ? { kind: 'theme' } : { kind: 'menu', name: holder.name };
}

/** The store views the menu serves, by the names the shop gives them, in the menu's order. */
const lookedStores = (facts: EditorFacts): readonly LookedStore[] =>
    facts.menu.storeIds.flatMap((id) => facts.stores.filter((store) => store.id === id).map(({ name }) => ({ id, name })));

/**
 * What every pane of the screen reads without being handed it: the display rules, the names of what is linked, the
 * ways to the media gallery and to the shop's icons, and the store view titles are read in.
 */
function ScreenContexts(props: {
    readonly rules: DisplayRules;
    readonly naming: LinkedNaming;
    readonly pictures: PicturePorts;
    readonly icons: IconPorts;
    readonly view: ViewedWording;
    readonly children: ComponentChildren;
}): JSX.Element {
    return (
        <DisplayRulesContext.Provider value={props.rules}>
            <LinkedNamingContext.Provider value={props.naming}>
                <PicturePortsContext.Provider value={props.pictures}>
                    <IconPortsContext.Provider value={props.icons}>
                        <TitleViewContext.Provider value={props.view}>{props.children}</TitleViewContext.Provider>
                    </IconPortsContext.Provider>
                </PicturePortsContext.Provider>
            </LinkedNamingContext.Provider>
        </DisplayRulesContext.Provider>
    );
}

function EditorScreen(props: EditorScreenProps): JSX.Element {
    const { shell, facts, ports, stores, searching, frames, messages, logger } = props;
    const names = useRef<LinkedThings>(NOTHING_LINKED);
    const { session } = props;
    const { setLive, publishedAt, setPublishedAt, lookingAt, lookAt } = session;
    const { state, actions } = useEditor(facts, ports, logger, () => names.current, session.opened);
    const draft = draftOf(state);
    const opened = draft?.version ?? session.opened;
    const switching = useSwitch(draft, actions.saveNow, session);
    const [creating, create] = useState(false);
    const creation = useVersionWrite(logger);
    const stale = draft?.standing.kind === 'stale';
    const ready = draft !== null && !stale && !draft.comparison && !switching.dirty && !switching.waiting;
    const publishing = usePublishing(
        {
            publishing: facts.mayPublish ? props.publishing : null,
            revision: ready ? draft.revision : null, stale: actions.stale, sent: actions.publishing,
        },
        logger
    );
    const asks = facts.mayChange && !facts.mayPublish && opened.kind === 'draft';
    const asking = useAsking(asks ? props.asking : null, session.asked, session.setAsked, logger);
    const dismissals = useDismissals();
    const making = publishing.ask ?? asking.ask;
    const storedFirst = useStoredFirst(draft, {
        save: actions.saveNow, compare: actions.retryComparison, act: () => making?.(),
    });
    const { translator } = usePage();
    const { t } = translator;
    const { locale, translator: kit } = useKit();
    const rules = useDisplayRules(props.rules, actions.edit !== null, props.viewAs.today, logger);
    const chosen = draft === null ? null : selectedPart(draft);
    const edit = actions.edit;
    // The store view the screen is looked at in: the preview is drawn for it, titles are typed and read in it and the
    // adding searches in it, so the catalogue's names and addresses are one shop's wherever they are read.
    const wording = useMemo(() => wordingOf(facts.stores, lookingAt), [facts.stores, lookingAt]);
    const titleKey = wording.code;
    // The visit the preview is drawn for, and the parts its render left out: what the render says reaches both the
    // draft's own events and the visit.
    const previewedStore = chosenPreview(facts.previews, lookingAt)?.storeId ?? null;
    const { viewAs, mode, changeMode } = props;
    const { heard, view, today } = viewAs;
    const visit = useMemo(() => previewedStore === null ? null : ({
        storeId: previewedStore, groupId: view.groupId, day: dayLooked(view, today), page: view.page,
    }), [previewedStore, view, today]);
    const [adding, setAdding] = useState<Adding | null>(null);
    const source = draft?.campaignSource;
    const persisted = useMemo(() => !facts.mayChange && opened.kind === 'campaign' && source ? {
        version: opened.id, revision: source.revision, baseKey: source.baseKey,
        token: source.previewToken ?? null, loading: ports.loading,
    } : undefined, [facts.mayChange, opened.kind, opened.id, source, ports.loading]);
    const [screen, chooseScreen] = useState<string | null>(null);
    const [focus, setFocus] = useState<{ field: string | null } | null>(null);
    const previewColumn = useRef<HTMLDivElement>(null);
    const routes = useMemo((): CheckRoutes => {
        const pick = (part: string | null, tab: 'items' | 'design', field: string | null = null) => {
            setAdding(null);
            actions.showTab(tab);
            actions.select(part);
            setFocus({ field });
        };
        return {
            open(part, store, alt) {
                if (store !== null) {
                    lookAt(store);
                }
                pick(part, 'items', alt ? 'mega-menu-part-' + part + '-alt' : null);
            },
            design: part => pick(part, 'design'),
            show(store) {
                lookAt(store);
                pick(null, 'items');
            },
            view(bar) {
                lookAt(bar.storeId);
                chooseScreen(bar.first.name);
                viewAs.actions.lookAs(bar.group, null);
                previewColumn.current?.querySelector<HTMLElement>('.mega-menu-preview-tools select')?.focus();
                previewColumn.current?.scrollIntoView?.({ block: 'start' });
            },
        };
    }, [actions, viewAs.actions, lookAt]);
    const linkedFacts = useMemo(() => draft?.linked ? { ...facts, linked: draft.linked } : facts,
        [facts, draft?.linked]);
    const checks = useChecks({ ...props, facts: linkedFacts }, draft, rules.vocabulary, routes);
    const screens = useMemo(() => draft && chosenScreens(
        inspectorScreens(facts.families, facts.stores, lookingAt, draft.design), screen
    ), [facts.families, facts.stores, lookingAt, draft?.design, screen]);
    const selection = usePreviewSelection(t, facts.descriptions, draft?.tree.parts ?? [], chosen, lookingAt,
        opened.id, screens?.current === PHONE, mode);
    const { reported } = selection;
    const listening = useMemo(
        () => (messages === null ? null : {
            messages,
            said: (saying: FromThePreview): void => {
                if (saying.type === 'submenuShown') {
                    reported(saying);
                }
                if (saying.type === 'addBlockAsked' && edit && draft && mode === 'edit') {
                    const column = locate(draft.tree.parts, saying.columnId)?.part;
                    if (column && partKind(facts.descriptions, column.kind)?.placeOfChildren === 'column') {
                        actions.showTab('items');
                        actions.select(null);
                        setAdding({ into: column.id });
                    }
                }
                if (saying.type === 'partClicked') {
                    setAdding(null);
                }
                heard(saying);
                actions.heard(saying);
            },
        }),
        [messages, actions, heard, edit, draft, facts.descriptions, reported, mode]
    );
    // What marks a part's row in the tree, one marking per feature, in the order the marks are drawn.
    const markedHidden = t('editor.rule.markHidden');
    const markings = useMemo(
        (): readonly PartMarking[] => [
            ...(checks.summary ? [checks.summary.marking] : []),
            ruleMarking(facts.descriptions, rules.vocabulary, sentenceWords(translator, locale, today), translator),
            hiddenMarking(new Set(viewAs.hidden), markedHidden),
            screenMarking(screens, t),
            ownDesignMarking(t),
            untranslatedMarking(facts.descriptions, wording, t),
        ],
        [checks.summary, facts.descriptions, rules.vocabulary, translator, locale, viewAs.hidden, markedHidden, screens, t, wording]
    );
    const naming = useLinkedNaming(linkedFacts.linked, lookingAt, facts.menu.storeIds, facts.stores, switching.dirty);
    names.current = naming.linked;
    const whereIs = refusedPlace(facts.descriptions, () => names.current);
    const picturePorts = useMemo(
        (): PicturePorts => ({ choosing: props.pictures, files: props.pictureFiles }),
        [props.pictures, props.pictureFiles]
    );
    const iconPorts = useMemo(
        (): IconPorts => ({ finding: props.icons, timers: ports.timers, logger }),
        [props.icons, ports.timers, logger]
    );
    const { linked } = naming;
    // What the screen of a category group reaches: its two endpoints, the store view the screen is looking at and
    // the draft the server last accepted, since a group is read of the saved draft.
    const viewing = props.viewingGroups ?? null;
    const converting = props.convertingGroups ?? null;
    const group = useMemo((): GroupPorts | null => (viewing === null ? null : {
        viewing,
        converting: edit === null ? null : converting,
        storeId: lookingAt,
        storeName: stores.find((store) => store.id === lookingAt)?.name ?? '',
        saved: draft?.saved ?? 0,
        logger,
    }), [viewing, converting, edit, lookingAt, stores, draft?.saved, logger]);
    const campaign = opened.kind === 'campaign';
    // A campaign changes the items alone: the menu's own design and its places are the regular menu's.
    const regular = session.versions.find((version) => version.kind === 'draft')?.id;
    const moving = state.status === 'loading' || switching.waiting;
    const ofRegularMenu = (says: string, settings: JSX.Element): JSX.Element => (!campaign ? settings : (
        <RegularMenuOnly says={t(says)} onOpen={regular === undefined || moving ? null : () => switching.open(regular)}>
            {settings}
        </RegularMenuOnly>
    ));
    const sending = publishing.standing.kind === 'sending';
    const canCreate = facts.mayChange && opened.kind === 'draft' && ports.campaigns && ready
        && draft.campaignSource.revision === draft.revision && !sending;
    const settings = changedSettings(draft, campaign ? null : session.live, facts.headers);
    const wentLive = publishedMessage(
        servedNames(stores, session.live?.placement.storeIds ?? []),
        campaignsAhead(session.versions, facts.now.at).map(({ name }) => name),
        translator.list
    );
    const standing: VersionStanding = {
        opened,
        live: facts.liveVersion,
        changed: (draft?.changed ?? facts.changed) + Number(settings.placement) + Number(settings.design),
        pending: session.pending !== null,
        campaigns: session.versions.some((version) => version.kind === 'campaign'),
        meanwhile: meanwhileAt((draft ?? session.live)?.placement.place ?? 'header', session.stores, lookingAt),
        publishedAt,
    };

    return (
        <ScreenContexts rules={rules} naming={naming} pictures={picturePorts} icons={iconPorts} view={wording}>
            <CatalogueProvider blocks={props.blocks} listing={props.catalogue} storeId={lookingAt} logger={logger}>
                <PageShell
                    shell={shell}
                    icon="menu_open"
                    title={facts.menu.name}
                    trail={trailOf(shell)}
                    actions={(
                        <HeaderActions
                            kind={opened.kind}
                            versions={props.versions}
                            unsaved={draft !== null && unsaved(draft)}
                            save={facts.mayChange && (!campaign || edit)
                                ? { run: draft === null || stale ? null : actions.saveNow, busy: draft?.standing.kind === 'sending' }
                                : null}
                            publish={making === null ? null : {
                                offers: publishing.ask === null ? 'ask' : 'publish',
                                run: draft === null || switching.leaving || (campaign && !ports.campaigns) ? null : () => {
                                    dismissals.again(draft.standing);
                                    storedFirst.run();
                                },
                                busy: storedFirst.waiting || asking.busy || sending,
                            }}
                        />
                    )}
                    bar={(
                        <VersionBar
                            choices={versionChoices(session.versions, facts.liveVersion, publishedAt)}
                            opened={opened.id}
                            onOpen={switching.open}
                            create={canCreate ? () => { creation.clear(); create(true); } : undefined}
                            fixed={state.status === 'loading' || sending || switching.waiting || creation.busy}
                            comparing={draft?.comparison?.status}
                            badge={badgeOf(standing)}
                            line={lineOf(standing)}
                            stores={lookedStores(facts)}
                            lookingAt={lookingAt}
                            onLook={lookAt}
                            waiting={state.status === 'loading'}
                        />
                    )}
                >
                    <PageMain>
                        <StandingStrips opened={opened} session={session} asking={asking} dismissals={dismissals}
                            cancel={facts.mayPublish && !sending ? props.cancelPublish : undefined} logger={logger} />
                        {facts.mayChange ? null : (
                            <Notice tone="info" muted>{t('editor.readOnly')}</Notice>
                        )}
                        {state.status === 'loading' ? <EditorSkeleton /> : null}
                        {state.status === 'failed' ? (
                            <CardState
                                kind="failed"
                                title={t('editor.failed.title')}
                                text={t('editor.failed.text')}
                                action={{ onClick: actions.reload }}
                            />
                        ) : null}
                        {draft === null ? null : (
                            <>
                                {!stale && draft.standing.kind !== 'sending'
                                    && dismissals.kept(draft.comparison)?.status === 'failed' && (
                                    <MessageStrip tone="warning" onDismiss={() => dismissals.dismiss(draft.comparison)}
                                        action={{ label: kit.t('kit.state.retry'), onClick: actions.retryComparison }}>
                                        {t('editor.comparison.failed')}
                                    </MessageStrip>
                                )}
                                <EditorStrips
                                    standing={dismissals.kept(draft.standing) ?? { kind: 'fresh' }}
                                    savedMessage={campaign ? opened.startsAt
                                        ? t('editor.campaign.unchanged', opened.name, opened.startsAt.day, opened.startsAt.time)
                                        : t('editor.campaign.saved') : undefined}
                                    publishing={dismissals.kept(publishing.standing) ?? { kind: 'fresh' }}
                                    published={t(wentLive.key, ...wentLive.args)}
                                    blocked={storedFirst.blocked
                                        ? t(campaign ? 'editor.campaign.blocked' : 'editor.publish.blocked') : undefined}
                                    refusal={draft.refusal}
                                    labelOf={labelled(facts.descriptions)}
                                    onReload={() => { publishing.leave(); actions.reload(); }}
                                    onRetry={actions.saveNow}
                                    onDismissSave={() => { dismissals.dismiss(draft.standing); actions.dismissSave(); }}
                                    onDismissPublish={() => dismissals.dismiss(publishing.standing)}
                                    onDismissBlocked={storedFirst.dismissBlocked}
                                    onDismissRefusal={actions.dismissRefusal}
                                />
                                {edit && draft.converted && (
                                    <UndoStrip
                                        converted={draft.converted}
                                        descriptions={facts.descriptions}
                                        onUndo={(previous) => edit({ kind: 'undoConversion', previous })}
                                        onDismiss={actions.dismissConversion}
                                    />
                                )}
                                <div class="mega-menu-editor">
                                    <LeftColumn
                                        focus={focus}
                                        tab={draft.tab}
                                        onTab={actions.showTab}
                                        part={chosen}
                                        adding={edit === null ? null : adding}
                                        tree={memory => (
                                            <TreeRegion
                                                memory={memory}
                                                tree={draft.tree}
                                                screens={screens}
                                                descriptions={facts.descriptions}
                                                selected={draft.selected}
                                                previewed={draft.previewed}
                                                onSelect={actions.select}
                                                onAdd={edit === null ? null : (into): void => setAdding({ into })}
                                                onEdit={edit}
                                                marks={markings}
                                            />
                                        )}
                                        settings={chosen === null ? null : (
                                            <PreviewTab.Provider value={selection.tabs}>
                                                <FormRegion
                                                    part={chosen}
                                                    addressNote={url => checks.summary?.addressNote(chosen.id, url)}
                                                    checked={checks.summary?.marking}
                                                    descriptions={facts.descriptions}
                                                    parts={draft.tree.parts}
                                                    onBack={(): void => actions.select(null)}
                                                    group={!campaign && draft.tree.revision === draft.saved ? group : null}
                                                    screens={screens}
                                                    onEdit={edit}
                                                    onSelect={actions.select}
                                                    onAddBlock={edit === null ? undefined : () => {
                                                        setAdding({ into: chosen.id });
                                                        actions.select(null);
                                                    }}
                                                    onField={edit === null ? null : (change) => edit({ kind: 'setField', change })}
                                                    notice={(
                                                        <HiddenNotice
                                                            part={chosen}
                                                            hidden={viewAs.hidden.includes(chosen.id)}
                                                            view={viewAs.view}
                                                            today={viewAs.today}
                                                            groups={facts.customerGroups}
                                                            storeId={previewedStore}
                                                            seeing={props.seeing}
                                                            onViewAs={viewAs.actions.lookAs}
                                                            logger={logger}
                                                        />
                                                    )}
                                                >
                                                    <CategoryGroupRegion
                                                        part={chosen}
                                                        descriptions={facts.descriptions}
                                                        parts={draft.tree.parts}
                                                        onEdit={edit}
                                                        group={campaign ? null : group}
                                                    />
                                                    <PartDesignRow part={chosen} onOpen={(): void => actions.showTab('design')} />
                                                </FormRegion>
                                            </PreviewTab.Provider>
                                        )}
                                        additions={edit === null ? null : (
                                            <AdditionsPane
                                                tree={draft.tree}
                                                descriptions={facts.descriptions}
                                                into={adding?.into ?? null}
                                                storeId={lookingAt}
                                                searching={searching}
                                                timers={ports.timers}
                                                onAdd={edit}
                                                onBack={(): void => setAdding(null)}
                                                logger={logger}
                                            />
                                        )}
                                        menuDesign={ofRegularMenu('editor.campaign.regular.design', (
                                            <MenuDesignCard
                                                design={draft.design}
                                                families={familiesInUse(
                                                    facts.families,
                                                    facts.stores,
                                                    draft.placement.storeIds
                                                )}
                                                swatches={facts.accentSwatches}
                                                pictureLoading={facts.pictureLoading}
                                                submenuLoading={facts.submenuLoading}
                                                onDesign={campaign ? null : actions.setDesign}
                                            />
                                        ))}
                                        partDesign={chosen === null ? null : (
                                            <PartDesignPane
                                                part={chosen}
                                                screens={screens}
                                                descriptions={facts.descriptions}
                                                parts={draft.tree.parts}
                                                onBack={(): void => actions.select(null)}
                                            >
                                                <PartDesignForm
                                                    key={chosen.id}
                                                    part={chosen}
                                                    kind={partKind(facts.descriptions, chosen.kind)}
                                                    descriptions={facts.descriptions}
                                                    parts={draft.tree.parts}
                                                    menu={draft.design}
                                                    families={familiesInUse(facts.families, facts.stores, lookingAt === null ? [] : [lookingAt])}
                                                    pictures={props.pictures}
                                                    onEdit={edit}
                                                />
                                            </PartDesignPane>
                                        )}
                                        placement={ofRegularMenu('editor.campaign.regular.place', (
                                            <PlacementCard
                                                menuCode={facts.menu.code}
                                                placement={draft.placement}
                                                stores={session.stores}
                                                families={facts.families}
                                                partName={chosen === null ? null : partName(facts.descriptions, chosen, linked, titleKey)}
                                                onBackToPart={(): void => actions.showTab('items')}
                                                onPlacement={campaign ? null : actions.setPlacement}
                                            />
                                        ))}
                                    />
                                    <PreviewRegion
                                        previews={facts.previews}
                                        draft={draft}
                                        frames={frames}
                                        timers={ports.timers}
                                        width={screenWidth(screens)}
                                        live={{
                                            keeping: facts.mayChange ? props.keeping ?? null : null, whereIs,
                                            campaign, persisted, visitFailed: !!viewAs.retry,
                                            wanted: selection.wanted, onDrawn: checks.publish,
                                            addressing: props.addressing, visit, signing: viewAs.signing,
                                        }}
                                        listening={listening}
                                        retryVisit={viewAs.retry}
                                        picked={lookingAt}
                                        view={viewAs.viewed}
                                        controls={(
                                            <PreviewToolbar screens={screens} choose={chooseScreen} mode={mode} change={changeMode}>
                                                {props.addressing && (
                                                    <ViewAsRow groups={facts.customerGroups} pages={viewAs.pages} viewAs={viewAs} />
                                                )}
                                            </PreviewToolbar>
                                        )}
                                        note={t(mode === 'try' ? 'editor.preview.note.tryIt' : previewNote(draft.tab, chosen !== null))}
                                        panel={previewColumn}
                                    >
                                        {props.checking && props.keeping && facts.mayChange && previewedStore !== null && (
                                            <ChecksCard summary={checks.summary} status={checks.status} />
                                        )}
                                    </PreviewRegion>
                                </div>
                            </>
                        )}
                    </PageMain>
                    {switching.discard && <ConfirmVersion action="editor.campaign.discard"
                        onClose={switching.stay} confirm={switching.discard} />}
                    {creating && draft && canCreate && <CreateCampaign busy={creation.busy} failure={creation.failure}
                        onClose={() => { if (!creation.busy) create(false); }}
                        create={name => {
                            const campaigns = ports.campaigns;
                            if (!campaigns) return;
                            const { tree, baseKey } = draft.campaignSource;
                            creation.run(signal => campaigns.saveCampaign({ name, tree, baseKey }, signal), answer => {
                                if (answer.kind === 'stale') {
                                    create(false);
                                    actions.stale();
                                    return null;
                                }
                                if (answer.kind !== 'saved') return answer.kind === 'tooLong'
                                    ? 'editor.campaign.limit' : 'editor.campaign.failed';
                                session.accept(answer.version);
                                return null;
                            });
                        }} />}
                    {publishing.asking && draft && <PublishDrawer
                        facts={facts} versions={session} draft={draft} settings={settings} stores={stores} campaigns={ports.campaigns}
                        summary={checks.status === 'ready' ? checks.summary : null} vocabulary={rules.vocabulary} storeCode={titleKey} logger={logger}
                        onPublish={(at, note) => {
                            const going = goingLive(draft);
                            publishing.publish({ at, note }, (since) => {
                                setLive(going);
                                session.setPending(null);
                                session.setAsked(null);
                                setPublishedAt(since);
                                actions.wentLive();
                            }, session.setPending);
                        }}
                        onClose={publishing.leave}
                    />}
                    {rules.editing === null || rules.ports === null || draft === null || chosen === null || edit === null ? null : (
                        <RuleDrawer
                            key={`${chosen.id}|${rules.editing}`}
                            part={chosen}
                            field={rules.editing}
                            descriptions={facts.descriptions}
                            parts={draft.tree.parts}
                            version={opened}
                            standing={rules.standing}
                            builders={rules.ports.builders}
                            seeing={{
                                seeing: props.seeing,
                                pages: previewedStore === null ? pagesIn(facts.pages, lookingAt) : viewAs.pages,
                                startPage: viewAs.view.page,
                                storeId: previewedStore ?? lookingAt,
                                today: viewAs.today,
                                timers: ports.timers,
                            }}
                            onEdit={edit}
                            onClose={rules.close}
                            logger={logger}
                        />
                    )}
                </PageShell>
            </CatalogueProvider>
        </ScreenContexts>
    );
}

export function EditorIsland(props: EditorIslandProps): JSX.Element {
    const { document, loading, saving, counting, publishing, searching, frames, messages, timers, clock, logger } = props;
    const { locale } = useKit();
    const page = useMemo(() => ({
        translator: createPageTranslator(locale, document.phrases, logger),
        link: document.link,
    }), [locale, document, logger]);
    const session = useVersions(document.data, props.onSelectionChange);
    const versions = document.url('versions');
    const [mode, changeMode] = useState<PreviewMode>('edit');
    const { opened } = session;
    const firstDay = opened.startsAt && shopTime(opened.startsAt.at, document.data.zone).slice(0, 10);
    const store = chosenPreview(document.data.previews, session.lookingAt)?.storeId ?? null;
    const viewAs = useViewAs(document.data, store, props.addressing ?? null, logger, firstDay, opened.id);
    const ports = useMemo(
        (): EditorPorts => ({ loading, saving, counting, timers, clock, campaigns: props.campaigns }),
        [loading, saving, counting, timers, clock, props.campaigns]
    );

    return (
        <PageProvider page={page}>
            <EditorScreen
                key={session.opened.id + '-' + session.opened.revision}
                session={session}
                mode={mode}
                changeMode={changeMode}
                viewAs={viewAs}
                cancelPublish={props.cancelPublish}
                shell={document.shell}
                versions={session.selectedStore === null ? versions
                    : addressOf(versions, new Map([['store', String(session.selectedStore)]]))}
                facts={document.data}
                ports={ports}
                stores={document.stores}
                publishing={publishing}
                asking={props.asking}
                searching={searching}
                catalogue={props.catalogue ?? null}
                blocks={props.blocks}
                viewingGroups={props.viewingGroups ?? null}
                convertingGroups={props.convertingGroups ?? null}
                frames={frames}
                keeping={props.keeping}
                checking={props.checking}
                onDrawn={props.onDrawn}
                messages={messages ?? null}
                addressing={props.addressing ?? null}
                seeing={props.seeing ?? null}
                rules={props.rules ?? null}
                pictures={props.pictures ?? null}
                pictureFiles={props.pictureFiles ?? null}
                icons={props.icons ?? null}
                logger={logger}
            />
        </PageProvider>
    );
}
