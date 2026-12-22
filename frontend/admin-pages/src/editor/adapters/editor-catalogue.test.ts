/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The listing of what the shop has to link to, asked of the page's address with the store view it is named in and
 * read before the screen is given it: a member that does not hold stops the read at its place.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isContractError, type JsonClient } from '@hryvinskyi/admin-ui';
import { pageCatalogueListing, parseCatalogue } from './editor-catalogue.ts';

const category = (fields: Record<string, unknown> = {}): unknown => ({
    id: 11,
    parentId: 2,
    level: 2,
    name: 'Bags',
    ownName: true,
    tabEligible: false,
    included: true,
    url: 'https://shop.test/bags.html',
    products: 14,
    active: true,
    inBar: false,
    ...fields,
});

const page = (fields: Record<string, unknown> = {}): unknown => ({
    identifier: 'about-us',
    title: 'About us',
    url: 'https://shop.test/about-us',
    active: true,
    ...fields,
});

/** The place of the member that stopped the read; null when nothing did. */
function faultOf(answer: unknown): string | null {
    try {
        parseCatalogue(answer, '$');
    } catch (error) {
        return isContractError(error) ? error.path : String(error);
    }

    return null;
}

describe('the catalogue the shop answers', () => {
    it('keeps numeric block identifiers as text, and the words of the shop beside what they are about', () => {
        const options = {
            blocks: [{ identifier: '007', title: 'Help' }],
            attributes: [{ code: 'shade', label: 'Colour', heading: 'By colour' }, { code: 'size', label: 'Size' }],
            categoryLink: 'All %1',
        };
        assert.deepEqual(parseCatalogue({ categories: [], pages: [], ...options }, '$'), { categories: [], pages: [], ...options });
        assert.equal(faultOf({ categories: [], pages: [], blocks: [{ identifier: 7 }] }), '$["blocks"][0]["identifier"]');
    });
    it('is read as the categories and the pages a menu can lead to', () => {
        const read = parseCatalogue({ categories: [category()], pages: [page()] }, '$');

        assert.deepEqual(read, {
            categories: [{ id: 11, parentId: 2, level: 2, name: 'Bags', url: 'https://shop.test/bags.html', products: 14,
                active: true, ownName: true, tabEligible: false, included: true }],
            pages: [{ identifier: 'about-us', title: 'About us', url: 'https://shop.test/about-us', active: true }],
        });
    });

    it('is a shop with neither, when it has neither', () => {
        assert.deepEqual(parseCatalogue({ categories: [], pages: [] }, '$'), { categories: [], pages: [] });
    });

    it('stops the read at the member that does not hold', () => {
        for (const key of ['ownName', 'tabEligible', 'included']) {
            assert.equal(faultOf({ categories: [category({ [key]: 1 })], pages: [] }), '$["categories"][0]["' + key + '"]');
        }
        assert.equal(faultOf({ categories: [category({ products: 'many' })], pages: [] }), '$["categories"][0]["products"]');
        assert.equal(faultOf({ categories: [], pages: [page({ active: 1 })] }), '$["pages"][0]["active"]');
        assert.equal(faultOf({ categories: [] }), '$["pages"]');
    });
});

describe('asking for the catalogue', () => {
    it('names the store view it is read in, and answers what the shop answered', async () => {
        const asked: string[] = [];
        const client: JsonClient = {
            get: (url) => {
                asked.push(url);

                return Promise.resolve({ categories: [category()], pages: [] });
            },
            post: () => Promise.reject(new Error('the catalogue is read, not written')),
        };

        const read = await pageCatalogueListing(client, () => 'https://admin.test/catalogue/id/7/key/c1/')
            .of(3, new AbortController().signal);

        assert.deepEqual(asked, ['https://admin.test/catalogue/id/7/key/c1/?storeId=3']);
        assert.equal(read.categories.length, 1);
    });
});
