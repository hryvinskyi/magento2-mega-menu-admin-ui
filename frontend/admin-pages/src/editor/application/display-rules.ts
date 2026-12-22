/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the island needs from outside to edit a part's display rule: what a rule may say, which the server answers
 * once for the editor, and the expression builder the rule is edited in, which the admin's module loader serves.
 *
 * The builder speaks in text: it is mounted with the stored rule as JSON, or nothing for no rule, and reports each
 * edit as the JSON of the rule it then holds. Reading that text as a rule is the island's.
 */
import type { RuleVocabulary } from '../domain/display-rule.ts';

/** The builder's configuration as the server publishes it; the builder reads and checks it itself. */
export type BuilderConfig = Readonly<Record<string, unknown>>;

/** What a rule may say: the builder's configuration whole, and the words the island needs of it. */
export interface RuleSetup {
    readonly builderConfig: BuilderConfig;
    readonly vocabulary: RuleVocabulary;
}

export interface RuleVocabularyReading {
    read(signal: AbortSignal): Promise<RuleSetup>;
}

export interface RuleBuilderOptions {
    /** The stored rule as JSON; empty for no rule. */
    readonly value: string;
    readonly config: BuilderConfig;
    /** The builder's heading, worded. */
    readonly label: string;
    /** The heading over the rule read back in words, worded. */
    readonly previewTitle: string;
}

/** One builder mounted into the page. */
export interface RuleBuilderHandle {
    /** Shows another rule, given as JSON; the change is not reported back. */
    setValue(value: string): void;
    /** Takes the builder out of the page. */
    destroy(): void;
}

export interface RuleBuilder {
    /**
     * Mounts a builder into `host`; `onChange` hears the JSON of each rule an edit leaves it holding, and `onDrawn`
     * that the builder can be seen: its own parts are read after it is mounted.
     */
    mount(
        host: HTMLElement, options: RuleBuilderOptions, onChange: (value: string) => void, onDrawn: () => void
    ): RuleBuilderHandle;
}

export interface RuleBuilders {
    /** The builder, loaded the first time it is asked for; a load that failed is tried again on the next ask. */
    load(): Promise<RuleBuilder>;
}

/** What editing display rules takes; the screen offers no rule editing without it. */
export interface DisplayRulePorts {
    readonly reading: RuleVocabularyReading;
    readonly builders: RuleBuilders;
}
