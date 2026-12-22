import assert from 'node:assert/strict';
import { it } from 'node:test';
import { designChangeInWords } from './design-in-words.ts';

const words = new Map(Object.entries({
    align: 'Alignment', alignCenter: 'Centred', alignLeft: 'Left', letters: 'Letters', capitals: 'Capitals', asTyped: 'As typed',
    barFrom: 'The menu is a bar from', mobile: 'A submenu', drill: 'Slides', accordion: 'Opens in place', bottom: 'Bottom bar',
    pictures: 'Pictures are loaded', picturesPage: 'With the page', accentField: 'Accent', themeAccent: 'The theme’s accent',
}).map(([key, phrase]): [string, string] => ['editor.design.' + key, phrase]));
const say = (key: string): string => words.get(key) ?? key;

for (const [field, before, after, said] of [
    ['align', 'left', 'center', 'Alignment: Left → Centred.'],
    ['caps', true, false, 'Letters: Capitals → As typed.'],
    ['mobile', 'drill', 'accordion', 'A submenu: Slides → Opens in place.'],
    ['bottom', false, true, 'Bottom bar: change.off → change.on.'],
    ['images', '', 'page', 'Pictures are loaded: change.storeSetting → With the page.'],
    ['hl', '#7a4b1f', '', 'Accent: #7a4b1f → The theme’s accent.'],
    ['from', {}, { standard: 'l' }, 'The menu is a bar from: change.themeOwn → l.'],
    ['align', null, 'left', 'Alignment: Left.'],
    ['later', 'a', 'b', 'later.'],
] as const) {
    it(`says ${field} from ${JSON.stringify(before)} to ${JSON.stringify(after)} as the card of the Design words it`, () => {
        assert.equal(designChangeInWords({ field, before, after }, say), said);
    });
}
