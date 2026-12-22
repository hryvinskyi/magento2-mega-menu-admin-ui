/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Display rules on the screen: what a rule may say, read once for the editor, and which rule field the drawer is open
 * on. The part's form reads both through the context, so a rule shows as a sentence wherever the form draws it and
 * its button opens the drawer, without every control between the screen and the field passing them on.
 *
 * A vocabulary that could not be read is read again the next time a rule is opened. An admin who may not change the
 * menu, or a page with no way to edit rules, is offered no drawer.
 */
import { createContext } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useState } from 'preact/hooks';
import { createLatestRequest, settle, type Logger } from '@hryvinskyi/admin-ui';
import type { DisplayRulePorts, RuleSetup } from '../application/display-rules.ts';
import { NO_VOCABULARY, type RuleVocabulary } from '../domain/display-rule.ts';

const UNREAD = 'What a display rule may say could not be read.';

/** Where the reading of what a rule may say stands. */
export type VocabularyStanding =
    | { readonly kind: 'reading' }
    | { readonly kind: 'read'; readonly setup: RuleSetup }
    | { readonly kind: 'failed' };

export interface DisplayRules {
    readonly standing: VocabularyStanding;
    /** The words of what a rule may say; every fact named by its code until they are read. */
    readonly vocabulary: RuleVocabulary;
    /** The store's today, `YYYY-MM-DD`: a rule's day of another year says its year. */
    readonly today: string;
    /** Opens the drawer on a rule field of the chosen part; null when the screen offers no rule editing. */
    readonly open: ((field: string) => void) | null;
    /** The rule field the drawer is open on; null when it is closed. */
    readonly editing: string | null;
    readonly close: () => void;
    /** Loads the builder ahead of the drawer, so that the drawer opens with it. */
    readonly prepare: () => void;
    readonly ports: DisplayRulePorts | null;
}

const READING: VocabularyStanding = { kind: 'reading' };

const NO_RULES: DisplayRules = Object.freeze({
    standing: READING,
    vocabulary: NO_VOCABULARY,
    today: '',
    open: null,
    editing: null,
    close: (): void => undefined,
    prepare: (): void => undefined,
    ports: null,
});

export const DisplayRulesContext = createContext<DisplayRules>(NO_RULES);

/** Display rules as the screen holds them. */
export const useRules = (): DisplayRules => useContext(DisplayRulesContext);

/**
 * @param ports What editing rules takes; nothing when the page carries no way to.
 * @param mayChange Whether the admin may change the menu.
 * @param today The store's today, `YYYY-MM-DD`.
 */
export function useDisplayRules(
    ports: DisplayRulePorts | null,
    mayChange: boolean,
    today: string,
    logger: Logger
): DisplayRules {
    const [standing, setStanding] = useState<VocabularyStanding>(READING);
    const [editing, setEditing] = useState<string | null>(null);
    const request = useMemo(() => createLatestRequest((error: unknown): void => logger.error(UNREAD, error)), [logger]);
    const read = useCallback((): void => {
        if (ports === null) {
            return;
        }
        setStanding(READING);
        void request.run((signal) => ports.reading.read(signal)).then((outcome) => settle(outcome, {
            done: (setup) => setStanding({ kind: 'read', setup }),
            failed: () => setStanding({ kind: 'failed' }),
        }));
    }, [ports, request]);

    useEffect(() => {
        read();

        return (): void => request.cancel();
    }, [read, request]);

    const failed = standing.kind === 'failed';
    const open = useCallback((field: string): void => {
        if (failed) {
            read();
        }
        setEditing(field);
    }, [failed, read]);
    const close = useCallback((): void => setEditing(null), []);
    // A load that fails here is said by the drawer, which asks for the builder again.
    const prepare = useCallback((): void => void ports?.builders.load().catch(() => undefined), [ports]);

    return useMemo((): DisplayRules => ({
        standing,
        vocabulary: standing.kind === 'read' ? standing.setup.vocabulary : NO_VOCABULARY,
        today,
        open: ports === null || !mayChange ? null : open,
        editing,
        close,
        prepare,
        ports,
    }), [standing, ports, mayChange, today, open, editing, close, prepare]);
}
