/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import { Button } from '@hryvinskyi/admin-ui';
import { readFromThePreview, type ToThePreview } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { useScale } from './measures.ts';

/** How long the shop is given to draw the menu, in milliseconds. */
const PATIENCE = 20000;

interface Props {
    /** The page of the shop that draws the menu. */
    readonly src: string;
    /** The screen the menu is drawn on; the drawing is scaled to the element it stands in. */
    readonly width: number;
    readonly height: number;
    readonly words: { readonly title: string; readonly busy: string; readonly failed: string; readonly retry: string };
    /** What the frame is told once it listens, and again whenever it changes; null when there is nothing to tell. */
    readonly tell: ToThePreview | null;
    readonly reload: () => void;
    /** Hears the click key of the bar item a person picks in the menu. */
    readonly picked?: (key: string) => void;
}

/**
 * The menu itself, on a page of the shop drawn to fit its element.
 *
 * The shop keeps what it was asked to draw for a short time and draws another version afterwards. It says so, and then
 * the frame is taken away for good: a menu nobody asked for is worse than none.
 */
export function FramedMenu({ src, width, height, words, tell, reload, picked }: Props) {
    const frame = useRef<HTMLIFrameElement>(null);
    const { box, scale } = useScale(width);
    const [status, set] = useState<'loading' | 'ready' | 'late' | 'expired'>('loading');
    const { origin } = new URL(src);
    useEffect(() => {
        if (status !== 'loading') return undefined;
        const timer = window.setTimeout(() => set('late'), PATIENCE);
        return () => window.clearTimeout(timer);
    }, [status]);
    useEffect(() => {
        const receive = (event: MessageEvent) => {
            const shop = frame.current?.contentWindow;
            if (!shop || event.origin !== origin || event.source !== shop) return;
            const said = readFromThePreview(event.data);
            if (said?.type === 'ready') set('ready');
            if (said?.type === 'drawn' && said.outcome === 'expired') set('expired');
            if (said?.type === 'barItemPicked') picked?.(said.key);
        };
        window.addEventListener('message', receive);
        return () => window.removeEventListener('message', receive);
    }, [origin, picked]);
    useEffect(() => {
        if (tell && status === 'ready') frame.current?.contentWindow?.postMessage(tell, origin);
    }, [status, origin, tell]);
    return <div class="mega-menu-frame" ref={box} aria-busy={status === 'loading'}
        style={{ height: Math.round(height * scale) + 'px' }}>
        {status !== 'expired' && <iframe ref={frame} title={words.title} src={src} width={width} height={height}
            hidden={status === 'late'} referrerPolicy="no-referrer" style={{ transform: 'scale(' + scale + ')' }} />}
        {status === 'loading' && <span role="status">{words.busy}</span>}
        {(status === 'late' || status === 'expired') && <div role="alert">{words.failed}
            <Button variant="link" onClick={reload}>{words.retry}</Button>
        </div>}
    </div>;
}
