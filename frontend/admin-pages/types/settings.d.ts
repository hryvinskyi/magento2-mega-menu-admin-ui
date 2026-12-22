/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/*
 * The type surface of the settings page's scripts, under the module ids the admin's RequireJS loads them by, and of
 * the parts of the admin's loader and of its form validation they use.
 */

declare module 'Hryvinskyi_MegaMenuAdminUi/js/settings/corrections' {
    /** The two values a person types on the settings page. */
    export type Rule = 'time' | 'delay';

    /** What the page checks before it is sent, and the sentence for a number of refused fields. */
    export interface Corrections {
        readonly checks: Readonly<Record<Rule, (value: string) => boolean>>;
        sentence(refused: readonly string[], prefix: string, sentences: readonly string[]): string;
    }
}

declare module 'Hryvinskyi_MegaMenuAdminUi/js/settings/refusals' {
    import type { Rule } from 'Hryvinskyi_MegaMenuAdminUi/js/settings/corrections';

    /** What the page prints for the script: the form, the start of its fields' ids, and the wording. */
    export interface Config {
        readonly form: string;
        readonly prefix: string;
        readonly messages: Readonly<Record<Rule, string>>;
        readonly sentences: readonly string[];
    }

    /** The validator the form hands over when it refuses to be sent. */
    export interface Validator {
        readonly errorList: readonly { readonly element: HTMLElement }[];
    }

    /** A selected form, as far as the script listens to it. */
    export interface Form {
        on(events: string, listener: (event: unknown, validator: Validator) => void): Form;
    }

    /** The library the admin's forms are validated with. */
    export interface Library {
        (selector: string): Form;
        readonly validator: {
            addMethod(name: string, check: (value: string) => boolean, message: string): void;
        };
    }
}

/**
 * Declares a module of the admin's RequireJS: the loader resolves each dependency id and hands the modules to the
 * factory in the same order; the factory's answer is the module
 */
declare function define<Modules extends readonly unknown[]>(
    dependencies: readonly string[],
    factory: (...modules: Modules) => unknown,
): void;
