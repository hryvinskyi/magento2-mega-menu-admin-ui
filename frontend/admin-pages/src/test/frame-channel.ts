/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { act, fireEvent } from '@testing-library/preact';
import { ready, type FromThePreview, type ToThePreview } from 'Hryvinskyi_MegaMenuApi/preview-protocol';

export async function connectFrame(container: Element) {
    const frame = [...container.querySelectorAll('iframe')].at(-1);
    assert.ok(frame);
    const sent: ToThePreview[] = [];
    const origin = new URL(frame.src).origin;
    const source = {
        postMessage(message: ToThePreview, target: string) {
            assert.equal(target, origin);
            sent.push(message);
        },
    };
    Object.defineProperty(frame, 'contentWindow', { value: source, configurable: true });
    const report = async (data: FromThePreview) => {
        const event = new MessageEvent('message', { data, origin });
        Object.defineProperty(event, 'source', { value: source });
        await act(() => void window.dispatchEvent(event));
    };
    fireEvent.load(frame);
    await report(ready());
    return { frame, sent, report };
}
