/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The expression builder mounted into an element of the drawer: loaded once the vocabulary is read, mounted on the
 * rule the drawer opened with, and taken out of the page when the drawer goes away.
 *
 * Each edit in the builder is handed on as the text of the rule it then holds. A builder that does not load — or a
 * vocabulary that could not be read, without which the builder has nothing to offer — is a failure the drawer says.
 */
import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Logger } from '@hryvinskyi/admin-ui';
import type { RuleBuilderHandle, RuleBuilders } from '../application/display-rules.ts';
import type { VocabularyStanding } from './use-display-rules.ts';

const UNLOADED = 'The expression builder could not be loaded.';

export type BuilderStanding = 'loading' | 'ready' | 'failed';

export interface MountedBuilder {
    /** The element the builder is mounted into. */
    readonly host: RefObject<HTMLDivElement>;
    readonly standing: BuilderStanding;
}

/**
 * @param initial The rule to mount the builder on, as JSON; empty for no rule. Read once.
 * @param label The builder's heading, worded.
 * @param previewTitle The heading over the rule read back in words, worded.
 * @param onChange Hears the JSON of each rule an edit leaves the builder holding.
 */
export function useRuleBuilder(
    builders: RuleBuilders,
    vocabulary: VocabularyStanding,
    initial: string,
    label: string,
    previewTitle: string,
    onChange: (value: string) => void,
    logger: Logger
): MountedBuilder {
    const host = useRef<HTMLDivElement>(null);
    const [standing, setStanding] = useState<BuilderStanding>('loading');
    const value = useRef(initial);
    const changed = useRef(onChange);
    changed.current = onChange;
    const config = vocabulary.kind === 'read' ? vocabulary.setup.builderConfig : null;
    const unread = vocabulary.kind === 'failed';

    useEffect(() => {
        if (unread) {
            setStanding('failed');

            return undefined;
        }
        if (config === null) {
            setStanding('loading');

            return undefined;
        }
        let live = true;
        let handle: RuleBuilderHandle | null = null;
        builders.load().then((builder) => {
            const element = host.current;
            if (!live || element === null) {
                return;
            }
            handle = builder.mount(element, { value: value.current, config, label, previewTitle }, (text) => {
                value.current = text;
                changed.current(text);
            }, () => {
                if (live) {
                    setStanding('ready');
                }
            });
        }).catch((error: unknown) => {
            logger.error(UNLOADED, error);
            if (live) {
                setStanding('failed');
            }
        });

        return (): void => {
            live = false;
            handle?.destroy();
        };
    }, [builders, config, unread, label, previewTitle, logger]);

    return { host, standing };
}
