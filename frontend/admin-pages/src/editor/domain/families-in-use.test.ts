/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Which theme families the Design of a menu is drawn for: those of the store views the menu is placed in; a menu in
 * no store view yet is drawn for the families of the store views it may serve, and a shop whose themes belong to no
 * family the storefront knows still gets a field for every family there is, rather than none.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { familiesInUse, type ThemeFamily } from './theme-family.ts';

const family = (code: string): ThemeFamily => ({
    code,
    label: code,
    breakpoints: [{ name: 'm', width: 768 }],
    barFrom: 'm',
    colours: { ink: '#333333', bar: '#ffffff', panel: '#ffffff', soft: '#6d6d6d', accent: '#c4281c' },
});

const FAMILIES: readonly ThemeFamily[] = [family('standard'), family('hyva')];

const STORES = [
    { id: 1, family: 'standard' },
    { id: 2, family: 'hyva' },
    { id: 3, family: null },
] as const;

const codes = (families: readonly ThemeFamily[]): readonly string[] => families.map((one) => one.code);

describe('the theme families a menu’s Design is drawn for', () => {
    it('are those of the store views the menu is placed in, in the order the shop registers them', () => {
        assert.deepEqual(codes(familiesInUse(FAMILIES, STORES, [2])), ['hyva']);
        assert.deepEqual(codes(familiesInUse(FAMILIES, STORES, [2, 1])), ['standard', 'hyva']);
    });

    it('are those of every store view it may serve while it is placed in none', () => {
        assert.deepEqual(codes(familiesInUse(FAMILIES, STORES, [])), ['standard', 'hyva']);
    });

    it('have the widths of the theme of the first such store view', () => {
        const own = [{ name: 'm', width: 900 }];
        const stores = [
            { id: 1, family: 'standard' },
            { id: 2, family: 'hyva', breakpoints: own },
            { id: 4, family: 'hyva', breakpoints: [{ name: 'm', width: 1000 }] },
        ];

        assert.deepEqual(
            familiesInUse(FAMILIES, stores, [1, 2, 4]).map((one) => one.breakpoints),
            [[{ name: 'm', width: 768 }], own]
        );
    });

    it('are every family when no store view it uses has a theme of a family', () => {
        assert.deepEqual(codes(familiesInUse(FAMILIES, [{ id: 3, family: null }], [3])), ['standard', 'hyva']);
    });
});
