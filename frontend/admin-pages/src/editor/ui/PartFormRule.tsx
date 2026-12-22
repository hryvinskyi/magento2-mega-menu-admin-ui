/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A part's display rule in its form: when the part is shown, read as a sentence — "Only when …", or "Always, to
 * everyone" when nothing in its rule counts — and the button that opens the drawer the rule is edited in.
 *
 * The rule is not edited here: the drawer writes it. An admin who may only look is shown the sentence and no button.
 */
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { useKit, usePage } from '@hryvinskyi/admin-ui';
import { readRule } from '../domain/display-rule.ts';
import { ruleSentence } from '../domain/rule-sentence.ts';
import { ReadField } from './PartFormRead.tsx';
import type { ControlProps } from './PartFormTypes.ts';
import { sentenceWords } from './rule-words.ts';
import { useRules } from './use-display-rules.ts';

export function RuleControl({ id, field, value, readOnly }: ControlProps): JSX.Element {
    const { translator } = usePage();
    const { locale } = useKit();
    const { vocabulary, today, open, prepare } = useRules();
    const rule = readRule(value);
    const sentence = rule === null ? null : ruleSentence(rule, vocabulary, sentenceWords(translator, locale, today));
    const opening = readOnly ? null : open;
    const editable = opening !== null;
    useEffect(() => {
        if (editable) {
            prepare();
        }
    }, [editable, prepare]);

    return (
        <ReadField
            id={id}
            icon={sentence === null ? 'visibility' : 'rule'}
            value={sentence === null ? translator.t('editor.rule.always') : translator.t('editor.rule.onlyWhen', sentence)}
            action={opening === null ? undefined : {
                label: translator.t(sentence === null ? 'editor.rule.add' : 'editor.rule.change'),
                run: () => opening(field.name),
            }}
        />
    );
}
