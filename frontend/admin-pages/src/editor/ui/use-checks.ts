/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useKit, usePage, type Logger } from '@hryvinskyi/admin-ui';
import type { EditorFacts } from '../adapters/editor-document.ts';
import { inspectDraft, type Checking } from '../application/checks.ts';
import type { DraftOnScreen } from '../application/editor-state.ts';
import type { DrawnDraft } from '../application/live-preview.ts';
import type { CatalogueListing } from '../application/ports.ts';
import type { RuleSeeing } from '../application/view-as.ts';
import { mergedFindings, type Finding } from '../domain/checks/findings.ts';
import type { RuleVocabulary } from '../domain/display-rule.ts';
import type { MenuDesign } from '../domain/menu-design.ts';
import type { Part } from '../domain/tree.ts';
import { checkContext } from './check-context.ts';
import { checkSummary, type CheckRoutes } from './check-words.ts';
import type { LiveControls } from './use-live-preview.ts';

type Report = Exclude<Awaited<ReturnType<typeof inspectDraft>>, 'expired'>;
type Status = 'waiting' | 'busy' | 'failed' | 'ready';
/** What was found the last time the checks ended, with the draft it was found in. */
interface Found {
    readonly report: Report;
    readonly findings: readonly Finding[];
    readonly parts: readonly Part[];
    readonly design: MenuDesign;
}
/** A result stays until the next one takes its place, so an edit does not empty the card and the tree of it. */
interface State {
    readonly status: Status;
    readonly found: Found | null;
}

const NOTHING_FOUND: State = { status: 'waiting', found: null };

interface Options {
    facts: EditorFacts;
    checking: Checking | undefined;
    seeing: RuleSeeing | null;
    catalogue: CatalogueListing | null;
    logger: Logger;
    onDrawn?: LiveControls['onDrawn'];
}

export function useChecks(options: Options, draft: DraftOnScreen | null, vocabulary: RuleVocabulary, routes: CheckRoutes) {
    const { checking, facts, seeing, catalogue, logger, onDrawn } = options;
    const { translator } = usePage();
    const { locale } = useKit();
    const active = useRef<AbortController | null>(null);
    const [state, setState] = useState<State>(NOTHING_FOUND);
    const parts = draft?.tree.parts;
    const design = draft?.design;
    const publish = useCallback((drawn: DrawnDraft | null, replace?: () => void) => {
        onDrawn?.(drawn);
        active.current?.abort();
        active.current = null;
        if (!drawn || !checking || !parts || !design) {
            setState(({ found }) => ({ status: 'waiting', found }));
            return;
        }
        const controller = new AbortController();
        active.current = controller;
        const { signal } = controller;
        setState(({ found }) => ({ status: 'busy', found }));
        void inspectDraft({ ...facts, parts, vocabulary, seeing, catalogue }, checking, drawn.token, signal)
            .then(report => {
                if (signal.aborted) {
                    return;
                }
                if (report === 'expired') {
                    if (replace) {
                        replace();
                    } else {
                        setState({ status: 'failed', found: null });
                    }
                    return;
                }
                const findings = mergedFindings(report.findings, { ...facts, ...report, drawn, parts, design });
                setState({ status: 'ready', found: { report, findings, parts, design } });
            }).catch((reason: unknown) => {
                if (!signal.aborted) {
                    controller.abort();
                    logger.error('The menu checks could not be completed.', reason);
                    setState({ status: 'failed', found: null });
                }
            });
    }, [onDrawn, checking, parts, design, facts, vocabulary, seeing, catalogue, logger]);

    // Another menu on the screen, or none yet: nothing found in the one before is said of it.
    const loaded = draft !== null;
    const version = draft?.version?.id;
    useLayoutEffect(() => (): void => setState(NOTHING_FOUND), [loaded, version]);

    const { found } = state;
    const summary = useMemo(() => {
        if (!loaded || found === null) {
            return null;
        }
        const { report, findings, parts, design } = found;
        const { rules } = report;

        return checkSummary(checkContext({ facts, vocabulary, translator, locale, routes }, { parts, design, rules }), findings);
    }, [found, loaded, facts, routes, locale, translator, vocabulary]);

    return { publish, status: state.status, summary };
}
