/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sentences of what a person does on the Menus page, chosen from the phrases the server sent for the codes the
 * domain gives a moment: a fault of the "New menu" form, what a store view says about its header, the question before
 * a delete, and the result of an action. Each code has its own sentence in an exhaustive map, so a code the page does
 * not word is a type error, not a blank. Names are joined the admin's locale's way.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import type { StartingCategories } from '../domain/model.ts';
import type { NameFault, NameFaultCode, StoreNote, StoreNoteCode, StoresFault } from '../domain/new-menu.ts';
import type { ActionResult, ActionResultCode, DeleteQuestion, DeleteQuestionCode } from '../domain/row-actions.ts';

const NAME_FAULTS: { readonly [C in NameFaultCode]: (fault: NameFault<C>, words: Translator) => string } = {
    nameMissing: (_fault, words) => words.t('menus.fault.nameMissing'),
    nameTooLong: (_fault, words) => words.t('menus.fault.nameTooLong'),
    identifierTaken: (fault, words) => words.t('menus.fault.identifierTaken', fault.identifier),
};

const STORE_NOTES: { readonly [C in StoreNoteCode]: (note: StoreNote<C>, words: Translator) => string } = {
    closed: (_note, words) => words.t('menus.create.store.closed'),
    closedReassign: (note, words) => words.t('menus.create.store.closedReassign', note.menu),
    disabled: (_note, words) => words.t('menus.create.store.disabled'),
    reassign: (note, words) => words.t('menus.create.store.reassign', note.menu),
    takesPlace: (note, words) => words.t('menus.create.store.takesPlace', note.menu),
    shows: (note, words) => words.t('menus.create.store.shows', note.menu),
    own: (_note, words) => words.t('menus.create.store.own'),
    theme: (note, words) => words.t('menus.row.theme', note.theme),
    none: () => '',
};

const DELETE_QUESTIONS: { readonly [C in DeleteQuestionCode]: (question: DeleteQuestion<C>, words: Translator) => string } = {
    disabled: (question, words) => words.t('menus.delete.disabled', words.list(question.stores)),
    live: (question, words) => words.t('menus.delete.live', words.list(question.stores)),
    never: (_question, words) => words.t('menus.delete.never'),
    unplaced: (_question, words) => words.t('menus.delete.unplaced'),
};

const RESULTS: { readonly [C in ActionResultCode]: (result: ActionResult<C>, words: Translator) => string } = {
    created: (result, words) => words.t('menus.result.created', result.name),
    queued: (result, words) => words.t('menus.result.queued', result.name),
    copied: (result, words) => words.t('menus.result.copied', result.name),
    copiedDraft: (result, words) => words.t('menus.result.copiedDraft', result.name),
    renamed: (result, words) => words.t('menus.result.renamed', result.name, result.identifier),
    deleted: (result, words) => words.t('menus.result.deleted', result.name),
    deletedFrom: (result, words) =>
        words.tn('menus.result.deletedFrom', result.stores.length, result.name, words.list(result.stores)),
    exported: (result, words) => words.t('menus.result.exported', result.name, result.file),
    exportedAll: (result, words) => words.tn('menus.result.exportedAll', result.count, result.file),
    imported: (result, words) => words.t(
        'menus.result.imported',
        result.name,
        words.tn('menus.result.versions', result.versions),
        words.tn('menus.result.links', result.links),
    ),
    importedMany: (result, words) => words.t('menus.result.importedMany', words.list(result.names)),
};

export const nameFaultLine = <C extends NameFaultCode>(fault: NameFault<C>, words: Translator): string =>
    NAME_FAULTS[fault.code](fault, words);

/** The one fault of the store views: none is ticked for a header menu. */
export const storesFaultLine = (_fault: StoresFault, words: Translator): string => words.t('menus.fault.noStoreView');

/** What a store view says about its header beside its box; empty when there is nothing to say. */
export const storeNoteLine = <C extends StoreNoteCode>(note: StoreNote<C>, words: Translator): string =>
    STORE_NOTES[note.code](note, words);

/** What a menu that follows the catalogue starts with; it looks like the theme's own only when it leaves nothing out. */
export function catalogueSeedLine(starts: StartingCategories | undefined, { t, tn }: Translator): string {
    if (starts === undefined || starts.count === null || starts.leftOut === null) {
        return t('menus.create.seed.catalogue');
    }

    return starts.leftOut === 0
        ? tn('menus.create.categories', starts.count)
        : `${tn('menus.create.following', starts.count)} ${tn('menus.create.leftOut', starts.leftOut)}`;
}

export const deleteLine = <C extends DeleteQuestionCode>(question: DeleteQuestion<C>, words: Translator): string =>
    DELETE_QUESTIONS[question.code](question, words);

export const resultLine = <C extends ActionResultCode>(result: ActionResult<C>, words: Translator): string =>
    RESULTS[result.code](result, words);
