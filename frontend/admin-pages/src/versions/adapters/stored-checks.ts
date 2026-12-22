/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { at, ContractError, filledText, items, record, text } from '@hryvinskyi/admin-ui';
import type { FailedCheck } from '../../shared/ScheduleDrawer.tsx';

/** What the module that checks a draft needs of the page it runs on. */
export interface CheckedOn {
    readonly formKey: string;
    readonly locale: string;
    readonly signal: AbortSignal;
}

const failedCheck = (value: unknown, path: string): FailedCheck => {
    const fields = record(value, path);
    return {
        id: path,
        title: text(fields['title'], at(path, 'title')),
        description: text(fields['description'], at(path, 'description')),
    };
};

/**
 * The checks the stored draft fails, as the editor's own module finds and words them. The module is the one the shop
 * names in its answer, loaded when it is first needed, so this page holds no copy of a check.
 */
export async function storedChecks(review: unknown, page: CheckedOn): Promise<readonly FailedCheck[]> {
    const loaded: unknown = await import(filledText(record(review, '$')['module'], 'module'));
    const run = typeof loaded === 'object' && loaded !== null && 'storedDraftChecks' in loaded
        ? loaded.storedDraftChecks : null;
    if (typeof run !== 'function') throw new ContractError('module', 'a module that checks a stored draft');
    const answer: unknown = await run(review, page);
    return items(answer, 'checks', failedCheck);
}
