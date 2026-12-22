/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The expression builder, loaded through the admin's module loader the first time a rule is edited, and mounted with
 * the rail between conditions and groups nested as deep as the engine reads them.
 *
 * What the loader hands back is checked for a `mount` function before it is used; anything else fails the load,
 * naming the module. A load that failed is forgotten, so the next rule opened tries again.
 */
import type { ExpressionBuilderMountModule, MountExpressionBuilder } from 'Hryvinskyi_UiFormElements/js/expression-builder/mount';
import type { RuleBuilder, RuleBuilders } from '../application/display-rules.ts';
import { configFor } from '../domain/kept-operators.ts';

export const BUILDER_MODULE = 'Hryvinskyi_UiFormElements/js/expression-builder/mount';

/** What the builder has drawn: it renders into an element of its own inside the host. */
const DRAWN = ':scope > * > *';

/** How deep groups may be nested: as deep as the engine reads a rule. */
const MAX_GROUP_DEPTH = 5;

/** The admin's module loader: loads the modules named and hands them to `ready`, or the error to `failed`. */
export type ModuleLoader = (
    names: readonly string[],
    ready: (...modules: readonly unknown[]) => void,
    failed: (error: unknown) => void
) => void;

export class BuilderLoadError extends Error {
    constructor(cause: unknown) {
        super(`The module ${BUILDER_MODULE} did not load as an expression builder.`, { cause });
        this.name = 'BuilderLoadError';
    }
}

const isMountModule = (value: unknown): value is ExpressionBuilderMountModule =>
    typeof value === 'object' && value !== null && 'mount' in value && typeof value.mount === 'function';

const builderOf = (mount: MountExpressionBuilder): RuleBuilder => ({
    mount: (host, options, onChange, onDrawn) => {
        const drawing = new MutationObserver(() => {
            if (host.querySelector(DRAWN) !== null) {
                drawing.disconnect();
                onDrawn();
            }
        });
        drawing.observe(host, { childList: true, subtree: true });
        const handle = mount(host, {
            value: options.value,
            builderConfig: configFor(options.config, options.value),
            label: options.label,
            previewTitle: options.previewTitle,
            joinerStyle: 'rail',
            maxGroupDepth: MAX_GROUP_DEPTH,
        }, onChange);

        return {
            setValue: (value) => handle.setValue(value),
            destroy: () => {
                drawing.disconnect();
                handle.destroy();
            },
        };
    },
});

export function amdRuleBuilders(loader: ModuleLoader): RuleBuilders {
    let loading: Promise<RuleBuilder> | null = null;

    return Object.freeze({
        load(): Promise<RuleBuilder> {
            if (loading !== null) {
                return loading;
            }
            const attempt = new Promise<RuleBuilder>((resolve, reject) => {
                loader([BUILDER_MODULE], (module) => {
                    if (isMountModule(module)) {
                        resolve(builderOf(module.mount));
                    } else {
                        reject(new BuilderLoadError(module));
                    }
                }, (error) => reject(new BuilderLoadError(error)));
            });
            loading = attempt;
            attempt.catch(() => {
                if (loading === attempt) {
                    loading = null;
                }
            });

            return attempt;
        },
    });
}
