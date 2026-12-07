/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The browser's side of the page's files: a file the person chose, read as text only when asked for; and a file the
 * page hands over to save, offered under its name through a link to its text that is clicked once and let go.
 */
import type { ChosenFile, Downloads } from '../application/ports.ts';

/** A file from a file input, as the page asks for it. */
export const chosenFile = (file: File): ChosenFile => ({ name: file.name, size: file.size, text: () => file.text() });

/** Saves files through the page's document. */
export function browserDownloads(document: Document, addresses: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>): Downloads {
    return Object.freeze({
        save(fileName: string, text: string): void {
            const address = addresses.createObjectURL(new Blob([text], { type: 'application/json' }));
            const link = document.createElement('a');
            link.href = address;
            link.download = fileName;
            link.hidden = true;
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => addresses.revokeObjectURL(address), 0);
        },
    });
}
