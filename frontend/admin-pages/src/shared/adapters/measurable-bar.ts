/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** Reads a bar as the server describes it for a browser to measure, and the fonts to measure it in. */
import { at, bool, filledText, finite, items, nullable, record, text, wholeNumber } from '@hryvinskyi/admin-ui';

function badge(value: unknown, path: string) {
    const row = record(value, path);
    return {
        text: text(row['text'], at(path, 'text')),
        size: finite(row['size'], at(path, 'size')),
        weight: wholeNumber(row['weight'], at(path, 'weight')),
        spacing: wholeNumber(row['spacing'], at(path, 'spacing')),
    };
}

function entry(value: unknown, path: string) {
    const row = record(value, path);
    return {
        id: text(row['id'], at(path, 'id')),
        key: text(row['key'], at(path, 'key')),
        title: text(row['title'], at(path, 'title')),
        was: nullable(row['was'], at(path, 'was'), text),
        caps: bool(row['caps'], at(path, 'caps')),
        size: finite(row['size'], at(path, 'size')),
        weight: wholeNumber(row['weight'], at(path, 'weight')),
        spacing: wholeNumber(row['spacing'], at(path, 'spacing')),
        suffix: text(row['suffix'], at(path, 'suffix')),
        extra: wholeNumber(row['extra'], at(path, 'extra')),
        badge: nullable(row['badge'], at(path, 'badge'), badge),
    };
}

export function measurableBar(value: unknown, path: string) {
    const row = record(value, path);
    return {
        view: wholeNumber(row['view'], at(path, 'view')),
        campaign: nullable(row['campaign'], at(path, 'campaign'), wholeNumber),
        font: text(row['font'], at(path, 'font')),
        viewport: wholeNumber(row['viewport'], at(path, 'viewport')),
        room: wholeNumber(row['room'], at(path, 'room')),
        gap: wholeNumber(row['gap'], at(path, 'gap')),
        entries: items(row['entries'], at(path, 'entries'), entry),
    };
}

export function barFont(value: unknown, path: string) {
    const row = record(value, path);
    return {
        fontFamily: filledText(row['fontFamily'], at(path, 'fontFamily')),
        fontUrl: nullable(row['fontUrl'], at(path, 'fontUrl'), text),
        weight: wholeNumber(row['weight'], at(path, 'weight')),
    };
}
