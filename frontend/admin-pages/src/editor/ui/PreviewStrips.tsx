/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the preview region says above its frame: how the preview stands beside the screen, and why a page cannot be
 * shown.
 *
 * How it stands and why it cannot be shown are two things, each with its own words for each of its cases: a preview a
 * moment behind needs nothing from the person, one frozen at the last saved draft says why the saving has stopped,
 * and a page that cannot be shown says which of two things happened — the store view shows no mega menu, or the
 * storefront would not be framed here. A shop with no preview at all is the region's own line, not one of these.
 */
import type { JSX } from 'preact';
import { Notice, usePage, type MessageRole, type Tone, type Translator } from '@hryvinskyi/admin-ui';
import type { FrameVerdict, PreviewStanding, PreviewStandingKind } from '../application/preview.ts';

export interface PreviewStripsProps {
    readonly standing: PreviewStanding;
    readonly verdict: FrameVerdict;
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

export function PreviewStrips({ standing, verdict }: PreviewStripsProps): JSX.Element | null {
    const { translator: words } = usePage();
    const lines = [saidOf(standing, words), verdictSaid[verdict](words)].filter((said): said is Said => said !== null);
    if (lines.length === 0) {
        return null;
    }

    return (
        <div class="mega-menu-editor__preview-notes">
            {lines.map((said) => (
                <Notice key={said.line} tone={said.tone} role={said.role} icon={said.icon}>{said.line}</Notice>
            ))}
        </div>
    );
}
