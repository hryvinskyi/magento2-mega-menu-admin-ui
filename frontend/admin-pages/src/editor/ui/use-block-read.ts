/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import { createLatestRequest, settle, type Logger } from '@hryvinskyi/admin-ui';
import type { BlockReading } from '../application/ports.ts';

export const BlockReads = createContext<{
    readonly storeId: number | null;
    readonly reader: BlockReading | undefined;
    readonly logger: Logger;
} | null>(null);

type Read<T> = (port: BlockReading, storeId: number, signal: AbortSignal) => Promise<T>;
type Result<T> = { kind: 'ready'; rows: T } | { kind: 'loading' | 'failed' | 'empty' };

export function useBlockRead<T>(read: Read<T> | null): Result<T> {
    const ports = useContext(BlockReads);
    const storeId = ports?.storeId;
    const reader = ports?.reader;
    const logger = ports?.logger;
    const [answer, setAnswer] = useState<{ read: Read<T>; storeId: number; result: Result<T> }>();
    useEffect(() => {
        if (!read || !reader || storeId == null || !logger) {
            return;
        }
        const request = createLatestRequest((error) => logger.error('Could not read the block contents.', error));
        const show = (result: Result<T>) => setAnswer({ read, storeId, result });
        show({ kind: 'loading' });
        void request.run((signal) => read(reader, storeId, signal)).then((outcome) => settle(outcome, {
            done: (rows) => show({ kind: 'ready', rows }),
            failed: () => show({ kind: 'failed' }),
        }));

        return () => request.cancel();
    }, [read, reader, storeId, logger]);

    if (!read || !reader || storeId == null) {
        return { kind: 'empty' };
    }

    return answer?.read === read && answer.storeId === storeId ? answer.result : { kind: 'loading' };
}
