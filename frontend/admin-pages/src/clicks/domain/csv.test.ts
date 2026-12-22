/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { counted, destination, links } from '../fixtures.ts';
import { csv } from './csv.ts';
import { report } from './report.ts';

const heads = { link: 'Link', where: 'Where', clicks: 'Clicks', gone: 'No longer in the menu' };
const place = (link: { path: readonly string[] }) => link.path.join(' › ');
const file = (...more: ReturnType<typeof destination>[]) =>
    csv(report(counted, [...links, ...more], 7, 'phone'), heads, place).trim().split('\r\n');

it('the file has a line for each link with every day of the slice, and adds up to its total', () => {
    const [head, ...lines] = file();
    assert.equal(head, '"Link","Where","Clicks",2026-03-22,2026-03-23,2026-03-24,2026-03-25,2026-03-26,2026-03-27,2026-03-28');
    assert.equal(lines[1], '"Totes","Bags › By style",0,0,0,0,0,0,0,0');
    assert.equal(lines.at(-1), '"No longer in the menu","",4,0,0,0,0,0,0,4');
    const sum = (column: number) => lines.reduce((total, line) => total + Number(line.split(',')[column]), 0);
    assert.deepEqual([sum(2), sum(7), sum(9)], [7, 1, 6]);
});

it('a title that a spreadsheet would run as a formula is written as text', () => {
    assert.ok(file(destination('B', 'f', '  =SUM(1;2)"')).some(line => line.startsWith('"\'  =SUM(1;2)""",')));
});
