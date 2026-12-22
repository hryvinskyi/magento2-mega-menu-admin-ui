/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The drawer "Import a menu", over the list: the file chosen, with its size, and a way to choose it or another; then,
 * by the file's moment, what the server read in it — for each menu its name and identifier, its versions, its bar and
 * its links, and the campaigns that arrive without their dates; for each link this shop does not have, what it is, where it is linked from, its ways to go (leaving it
 * out, keeping it as an address when it has one) and what the chosen way does — or why it is no file to import; a
 * note; and at the footer's right edge Cancel, then "Import as a draft", which can be pressed once the server read
 * the file.
 *
 * Whatever came from the file — a name, a place, the member it starts with, the place of a fault — is printed as
 * text. A failure the drawer has no place for shows at its top, and the file and the choices stay. Escape, the scrim
 * and Close leave without importing; the kit's drawer moves the focus in and gives it back.
 */
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { Button, Drawer, Icon, MessageStrip, Notice, SegmentedControl, usePage } from '@hryvinskyi/admin-ui';
import { chosenFile } from '../adapters/browser-files.ts';
import {
    canRun,
    choiceOf,
    effectOf,
    fileLine,
    missingPlaces,
    offeredChoices,
    type ImportPreview,
    type ImportState,
    type ImportStepCode,
    type LinkChoice,
    type MissingLink,
} from '../domain/menu-import.ts';
import type { ImportDrawer as Drawn } from '../application/menus-screen.ts';
import type { ChosenFile } from '../application/ports.ts';
import { choiceLabel, effectLine, fileLineText, linkPlaces, linkTitle, refusalNotice } from './import-sentences.ts';

const FILE_INPUT = 'mega-menu-menus-import-file';

/** The kinds of file a person is offered to choose. */
const ACCEPTED = '.json,application/json';

export interface ImportDrawerProps {
    readonly drawer: Drawn;
    readonly sending: boolean;
    /** A failure of the drawer's own work it has no place for, worded; null when there is none. */
    readonly failure: string | null;
    /** The element focus returns to when the drawer closes. */
    readonly returnFocusId: string;
    readonly onChoose: (file: ChosenFile) => void;
    readonly onPick: (key: string, choice: LinkChoice) => void;
    readonly onRun: () => void;
    readonly onClose: () => void;
    readonly onDismissFailure: () => void;
}

interface StepView {
    readonly locked: boolean;
    readonly onPick: (key: string, choice: LinkChoice) => void;
}

function FileCard({ state, locked, onChoose }: { readonly state: ImportState; readonly locked: boolean; readonly onChoose: (file: ChosenFile) => void }): JSX.Element {
    const { translator } = usePage();
    const { t } = translator;
    const input = useRef<HTMLInputElement>(null);
    const file = state.step === 'empty' ? null : state.file;
    const line = fileLineText(fileLine(state), translator);
    const chosen = (event: Event): void => {
        const target = event.currentTarget;
        const picked = target instanceof HTMLInputElement ? target.files?.[0] : undefined;
        if (picked !== undefined) {
            onChoose(chosenFile(picked));
        }
        if (target instanceof HTMLInputElement) {
            target.value = '';
        }
    };
    return (
        <div class="mega-menu-menus__file" data-refused={state.step === 'refused' ? 'true' : undefined}>
            <span class="mega-menu-menus__file-tile"><Icon name="draft" size={20} /></span>
            <span class="mega-menu-menus__file-words">
                <span class="mega-menu-menus__file-name">{file === null ? t('menus.import.none') : file.name}</span>
                {line === '' ? null : <span class="mega-menu-menus__file-meta">{line}</span>}
            </span>
            <input
                ref={input}
                id={FILE_INPUT}
                type="file"
                accept={ACCEPTED}
                class="mega-menu-menus__file-input"
                tabIndex={-1}
                aria-hidden="true"
                onChange={chosen}
            />
            <Button variant="link" disabled={locked} onClick={() => input.current?.click()}>
                {t(file === null ? 'menus.import.choose' : 'menus.import.another')}
            </Button>
        </div>
    );
}

function MissingBlock({ link, state, view }: { readonly link: MissingLink; readonly state: ImportState; readonly view: StepView }): JSX.Element {
    const { translator } = usePage();
    const title = linkTitle(link, translator);
    const offered = offeredChoices(link);
    return (
        <li class="mega-menu-menus__miss">
            <span class="mega-menu-menus__miss-words">
                <span class="mega-menu-menus__miss-title">{title}</span>
                <span class="mega-menu-menus__miss-where">{linkPlaces(link, translator)}</span>
            </span>
            <SegmentedControl
                label={title}
                value={choiceOf(state, link.key)}
                options={offered.map((way) => ({ value: way, label: choiceLabel(way, translator) }))}
                disabled={view.locked}
                onChange={(value) => {
                    const picked = offered.find((way) => way === value);
                    if (picked !== undefined) {
                        view.onPick(link.key, picked);
                    }
                }}
            />
            <span class="mega-menu-menus__miss-effect">{effectLine(effectOf(state, link), translator)}</span>
        </li>
    );
}

function Preview({ preview, state, view }: { readonly preview: ImportPreview; readonly state: ImportState; readonly view: StepView }): JSX.Element {
    const { translator } = usePage();
    const { t, tn, n } = translator;
    return (
        <>
            {preview.menus.map((menu, index) => (
                <div key={index} class="hui-field">
                    <span class="hui-field__label">{t('menus.import.inFile')}</span>
                    <dl class="mega-menu-menus__facts">
                        <dt>{t('menus.import.fact.menu')}</dt>
                        <dd>{t('menus.import.fact.menuValue', menu.name, menu.code)}</dd>
                        <dt>{t('menus.import.fact.versions')}</dt>
                        <dd>{translator.list(menu.versions)}</dd>
                        <dt>{t('menus.import.fact.bar')}</dt>
                        <dd>{tn('menus.import.fact.barValue', menu.bar, n(menu.withSubmenu))}</dd>
                        <dt>{t('menus.import.fact.links')}</dt>
                        <dd>{tn('menus.import.fact.linksValue', menu.found, n(menu.links))}</dd>
                    </dl>
                    {menu.undated.length === 0 ? null : (
                        <Notice tone="warning">{tn('menus.import.undated', menu.undated.length, translator.list(menu.undated))}</Notice>
                    )}
                </div>
            ))}
            {preview.missing.length === 0 ? null : (
                <div class="hui-field">
                    <span class="hui-field__label">{tn('menus.import.missing', missingPlaces(preview))}</span>
                    <ul class="mega-menu-menus__missing">
                        {preview.missing.map((link) => <MissingBlock key={link.key} link={link} state={state} view={view} />)}
                    </ul>
                </div>
            )}
            <Notice tone="info" muted>{t('menus.import.note')}</Notice>
        </>
    );
}

function Refusal({ state }: { readonly state: ImportState<'refused'> }): JSX.Element {
    const notice = refusalNotice(state.refusal, usePage().translator);
    return (
        <Notice tone="error">
            <span class="mega-menu-menus__refusal">
                <strong>{notice.title}</strong> <span>{notice.text}</span>
            </span>
        </Notice>
    );
}

/** What the drawer shows under the file in each of its moments. */
const STEPS: { readonly [S in ImportStepCode]: (state: ImportState<S>, view: StepView) => JSX.Element | null } = {
    empty: () => null,
    reading: () => null,
    previewed: (state, view) => <Preview preview={state.preview} state={state} view={view} />,
    importing: (state, view) => <Preview preview={state.preview} state={state} view={view} />,
    failed: (state, view) => (state.preview === null ? null : <Preview preview={state.preview} state={state} view={view} />),
    refused: (state) => <Refusal state={state} />,
    done: () => null,
};

const stepView = <S extends ImportStepCode>(state: ImportState<S>, view: StepView): JSX.Element | null =>
    STEPS[state.step](state, view);

export function ImportDrawer(props: ImportDrawerProps): JSX.Element {
    const { drawer, sending, failure, returnFocusId, onChoose, onPick, onRun, onClose, onDismissFailure } = props;
    const { t } = usePage().translator;
    const state = drawer.state;
    const locked = state.step === 'importing';
    return (
        <Drawer
            title={t('menus.import.title')}
            aside={<span class="mega-menu-menus__drawer-text">{t('menus.import.text')}</span>}
            onClose={onClose}
            returnFocusId={returnFocusId}
            actions={(
                <span class="mega-menu-menus__drawer-actions">
                    <Button variant="quiet" onClick={onClose}>{t('menus.import.cancel')}</Button>
                    <Button variant="primary" iconEnd="arrow_forward" busy={sending} disabled={!canRun(state) && !locked} onClick={onRun}>
                        {t('menus.import.run')}
                    </Button>
                </span>
            )}
        >
            <div class="mega-menu-menus__import">
                {failure === null ? null : <MessageStrip tone="error" onDismiss={onDismissFailure}>{failure}</MessageStrip>}
                <FileCard state={state} locked={locked} onChoose={onChoose} />
                {stepView(state, { locked, onPick })}
            </div>
        </Drawer>
    );
}
