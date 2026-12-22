/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The expression builder, loaded through the page's module loader the first time a rule is edited: once for the
 * whole editor, again only after a load that failed, and mounted with the options a display rule needs.
 */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { condition, group, GROUP_TYPE } from '../../test/rule-fixtures.ts';
import { amdRuleBuilders, BuilderLoadError, BUILDER_MODULE, type ModuleLoader } from './rule-builder.ts';

const handle = { setValue: (): void => undefined, destroy: (): void => undefined };

it('loads the builder once, and mounts it with the rail between conditions and five levels of groups', async () => {
    const asked: (readonly string[])[] = [];
    const mounted: unknown[] = [];
    const loader: ModuleLoader = (names, ready) => {
        asked.push(names);
        ready({
            mount: (_host: HTMLElement, options: unknown) => {
                mounted.push(options);

                return handle;
            },
        });
    };
    const builders = amdRuleBuilders(loader);

    const builder = await builders.load();
    await builders.load();
    builder.mount(document.createElement('div'), { value: '', config: { combineType: 'mega_menu/combine' }, label: 'Show only when', previewTitle: 'Preview' }, () => undefined, () => undefined);

    assert.deepEqual(asked, [[BUILDER_MODULE]]);
    assert.deepEqual(mounted, [{
        value: '',
        builderConfig: { combineType: 'mega_menu/combine' },
        label: 'Show only when',
        previewTitle: 'Preview',
        joinerStyle: 'rail',
        maxGroupDepth: 5,
    }]);
});

it('offers an operator only a stored rule keeps to the field whose stored condition holds it, and to no other', async () => {
    const mounted: unknown[] = [];
    const loader: ModuleLoader = (_names, ready) => ready({
        mount: (_host: HTMLElement, options: unknown) => {
            mounted.push(options);

            return handle;
        },
    });
    const operators = ['==', '!=', '()'].map((value) => ({ value, label: value }));
    const field = (type: string) => ({ type, operators, keptOperators: ['==', '!='] });
    const free = { type: 'weather', operators };
    const config = { combineType: GROUP_TYPE, fields: [field('category_page'), field('cms_page'), free] };
    const stored = group('all', group('any', condition('category_page', '==', '12'), condition('cms_page', '()', 'about')));
    const builder = await amdRuleBuilders(loader).load();
    const offered = (value: string): unknown => {
        builder.mount(document.createElement('div'), { value, config, label: '', previewTitle: '' }, () => undefined, () => undefined);

        return mounted.at(-1);
    };
    const builderConfig = (first: readonly string[]) => ({
        combineType: GROUP_TYPE,
        fields: [
            { type: 'category_page', operators: operators.filter(({ value }) => first.includes(value)) },
            { type: 'cms_page', operators: operators.filter(({ value }) => value === '()') },
            free,
        ],
    });
    const rest = { label: '', previewTitle: '', joinerStyle: 'rail', maxGroupDepth: 5 };

    assert.deepEqual(offered(JSON.stringify(stored)), { ...rest, value: JSON.stringify(stored), builderConfig: builderConfig(['==', '()']) });
    assert.deepEqual(offered(''), { ...rest, value: '', builderConfig: builderConfig(['()']) });
});

it('fails a module that is no builder, naming the module', async () => {
    await assert.rejects(amdRuleBuilders((_names, ready) => ready({})).load(), BuilderLoadError);
});

it('loads again after a load that failed', async () => {
    let loads = 0;
    const loader: ModuleLoader = (_names, ready, failed) => {
        loads += 1;
        if (loads === 1) {
            failed(new Error('404'));
        } else {
            ready({ mount: () => handle });
        }
    };
    const builders = amdRuleBuilders(loader);

    await assert.rejects(builders.load(), BuilderLoadError);
    await builders.load();

    assert.equal(loads, 2);
});

it('tells that the builder is drawn once its own element holds something, and nothing after it is taken out', async () => {
    const rendered: HTMLElement[] = [];
    const builder = await amdRuleBuilders((_names, ready) => ready({
        mount: (host: HTMLElement) => {
            rendered.push(host.appendChild(document.createElement('div')));

            return handle;
        },
    })).load();
    let drawn = 0;
    const mounted = [0, 1].map(() => builder.mount(
        document.body.appendChild(document.createElement('div')), { value: '', config: {}, label: '', previewTitle: '' },
        () => undefined, () => void (drawn += 1)
    ));
    await setImmediate();
    assert.equal(drawn, 0, 'an empty element is no builder yet');
    mounted[1]?.destroy();
    rendered.forEach((element) => element.append(document.createElement('fieldset')));
    await setImmediate();
    assert.equal(drawn, 1);
});
