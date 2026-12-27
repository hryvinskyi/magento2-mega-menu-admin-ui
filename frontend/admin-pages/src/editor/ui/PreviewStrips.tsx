/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the preview region says above its frame: how the preview stands beside the screen, why a page cannot be
 * shown, and that the stage was not updated.
 *
 * How it stands and why it cannot be shown are two things, each with its own words for each of its cases: a preview a
 * moment behind needs nothing from the person, one frozen at the last saved draft says why the saving has stopped,
 * and a page that cannot be shown says which of two things happened — the store view shows no mega menu, or the
 * storefront would not be framed here. A drawing that did not come, while an earlier one stays on the stage, says the
 * stage was not updated. A shop with no preview at all is the region's own line, not one of these.
 */
import type { JSX } from 'preact';
import { Notice, usePage, type MessageRole, type Tone, type Translator } from '@hryvinskyi/admin-ui';
import type { FrameVerdict, StageSaying } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import type { PreviewStanding, PreviewStandingKind } from '../application/preview.ts';

export interface PreviewStripsProps {
    readonly standing: PreviewStanding;
    readonly refusal?: string | null | undefined;
    readonly retryVisit?: (() => void) | undefined;
    readonly campaign?: boolean;
    /** What the stage says about its frames. */
    readonly says: StageSaying;
}

/** One line the region says: nothing at all for a preview that is current and a page that is drawn. */
interface Said {
    readonly tone: Tone;
    readonly role?: MessageRole;
    readonly icon?: string;
    readonly line: string;
}

const standingSaid: { readonly [K in PreviewStandingKind]: (standing: PreviewStanding<K>, words: Translator) => Said | null } = {
    current: () => null,
    behind: (_standing, words) => ({ tone: 'info', role: 'none', line: words.t('editor.preview.behind') }),
    frozenByTree: (standing, words) => ({ tone: 'warning', line: words.t('editor.preview.frozen.tree', standing.path) }),
    frozenBySomeoneElse: (_standing, words) => ({ tone: 'warning', line: words.t('editor.preview.frozen.stale') }),
    frozenByFailure: (_standing, words) => ({ tone: 'warning', line: words.t('editor.preview.frozen.failed') }),
};

const verdictSaid: { readonly [K in FrameVerdict]: (words: Translator) => Said | null } = {
    loading: () => null,
    drawn: () => null,
    switchedOff: (words) => ({ tone: 'info', icon: 'visibility_off', line: words.t('editor.preview.off') }),
    refused: (words) => ({ tone: 'warning', line: words.t('editor.preview.refused') }),
};

const saidOf = <K extends PreviewStandingKind>(standing: PreviewStanding<K>, words: Translator): Said | null =>
    standingSaid[standing.kind](standing, words);

const missedSaid = (words: Translator): Said => ({ tone: 'warning', line: words.t('editor.preview.notUpdated') });

export function PreviewStrips({ standing, says, refusal, retryVisit, campaign }: PreviewStripsProps): JSX.Element {
    const { translator: words } = usePage();
    if (retryVisit) {
        return <Notice tone="warning" role="alert" action={{ label: words.t('editor.preview.retry'), onClick: retryVisit }}>
            {words.t('editor.preview.visitFailed')}
        </Notice>;
    }
    if (campaign && (refusal !== undefined || says.missed || says.verdict === 'refused')) {
        return <Notice tone="warning">{words.t('editor.preview.campaignFailed')}</Notice>;
    }
    const failure: Said | null = typeof refusal === 'string'
        ? { tone: 'warning', line: words.t('editor.preview.invalid', refusal) }
        : refusal === null || says.missed ? missedSaid(words) : null;
    const lines = [saidOf(standing, words), verdictSaid[says.verdict](words), failure]
        .filter((said): said is Said => said !== null);

    return (
        <div class="mega-menu-editor__preview-notes">
            {lines.map((said) => (
                <Notice key={said.line} tone={said.tone} role={said.role} icon={said.icon}>{said.line}</Notice>
            ))}
        </div>
    );
}
