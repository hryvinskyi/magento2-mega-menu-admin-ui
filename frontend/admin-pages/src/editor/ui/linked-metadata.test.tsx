/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, renderHook } from '@testing-library/preact';
import type { KnownThing } from '../domain/linked-things.ts';
import { CatalogueStandingContext } from './catalogue-standing.ts';
import { LinkedNamingContext, useLearnName, useLinked, useLinkedNaming } from './linked-naming.ts';

afterEach(cleanup);

const category = { k: 'cat', id: 3 };
const page = { k: 'cms', id: 'delivery' };
const catalogue = {
    categories: [{ id: 3, parentId: 2, level: 1, name: 'Bags', active: true, ownName: true, url: '/bags', products: 8 }],
    pages: [{ identifier: 'delivery', title: 'Delivery', active: true, url: '/delivery' }],
};

function naming(known: readonly KnownThing[] = []) {
    return renderHook(() => ({ learn: useLearnName(), linked: useLinked() }), {
        wrapper: function Store({ children }) {
            const names = useLinkedNaming(known, 2, [1, 2], []);

            return (
                <CatalogueStandingContext.Provider value={{ kind: 'listed', catalogue }}>
                    <LinkedNamingContext.Provider value={names}>{children}</LinkedNamingContext.Provider>
                </CatalogueStandingContext.Provider>
            );
        },
    }).result;
}

it('fills a newly picked category from the current catalogue without replacing the learned name', () => {
    const result = naming([{ storeId: 1, reference: category, name: 'Other', address: '/other', products: 12 }]);
    act(() => result.current.learn(category, 'Handbags'));

    assert.deepEqual(result.current.linked(category), { name: 'Handbags', address: '/bags', products: 8 });
});

it('fills a learned CMS page address by identifier without giving the page a product count', () => {
    const result = naming();
    act(() => result.current.learn(page, 'Shipping'));

    assert.deepEqual(result.current.linked(page), { name: 'Shipping', address: '/delivery', products: null });
});

it('keeps a zero count when the store only lacks the category address', () => {
    const result = naming([{ storeId: 2, reference: category, name: 'Local', address: null, products: 0 }]);

    assert.deepEqual(result.current.linked(category), { name: 'Local', address: '/bags', products: 0 });
});

it('keeps the store address when only the category count is missing', () => {
    const result = naming([{ storeId: 2, reference: category, name: 'Local', address: '/local', products: null }]);

    assert.deepEqual(result.current.linked(category), { name: 'Local', address: '/local', products: 8 });
});
