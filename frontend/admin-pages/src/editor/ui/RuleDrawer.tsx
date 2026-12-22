/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The drawer a part's display rule is edited in: the expression builder headed "Show only when", who sees the part
 * with the rule as it stands, and a note that the screen is no part of a rule.
 *
 * Nothing reaches the part until Apply. Apply writes the rule the builder holds — read as stored data, never kept as
 * the text the builder speaks — when something in it counts, and takes the rule out of the part when nothing does.
 * Remove the rule takes it out whatever the builder holds; Cancel and Close leave the part as it was. A builder that
 * does not load says so and offers no Apply, so a rule the admin cannot see is never written over.
 */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { Button, Drawer, Notice, usePage, type Logger } from '@hryvinskyi/admin-ui';
import type { PreviewPage } from '../adapters/editor-document.ts';
import type { Timers } from '../application/autosave.ts';
import type { RuleBuilders } from '../application/display-rules.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { RuleSeeing } from '../application/view-as.ts';
import { hasCompleteCondition, NO_VOCABULARY, readRule, ruleFromBuilder } from '../domain/display-rule.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { MenuVersion } from '../domain/menu-versions.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { Part } from '../domain/tree.ts';
import { usePartHeading } from './PartPaneHead.tsx';
import type { VocabularyStanding } from './use-display-rules.ts';
import { useRuleBuilder } from './use-rule-builder.ts';
import { WhoSeesIt } from './WhoSeesIt.tsx';

/** What "who sees it" is asked with. */
export interface RuleDrawerSeeing {
    readonly seeing: RuleSeeing | null;
    readonly pages: readonly PreviewPage[];
    /** The kind of page to answer for first: the one the preview looks at. */
    readonly startPage: string;
    readonly storeId: number | null;
    /** The store's today, `YYYY-MM-DD`. */
    readonly today: string;
    readonly timers: Timers;
}

export interface RuleDrawerProps {
    readonly part: Part;
    /** The rule field of the part the drawer edits. */
    readonly field: string;
    readonly descriptions: Descriptions;
    readonly parts: readonly Part[];
    readonly version: Pick<MenuVersion, 'kind' | 'name'>;
    readonly standing: VocabularyStanding;
    readonly builders: RuleBuilders;
    readonly seeing: RuleDrawerSeeing;
    readonly onEdit: (edit: TreeEdit) => void;
    readonly onClose: () => void;
    readonly logger: Logger;
}

/** The part's rule as the builder is mounted on it: its JSON, or nothing for no rule. */
const builderValue = (held: StoredValue | undefined): string =>
    (readRule(held) === null ? '' : JSON.stringify(held));

export function RuleDrawer(props: RuleDrawerProps): JSX.Element {
    const { part, field, standing, onEdit, onClose } = props;
    const { t } = usePage().translator;
    const heading = usePartHeading(props.descriptions, props.parts, part);
    const version = props.version.kind === 'campaign' ? props.version.name : t('editor.version.regular');
    const held = part.values[field];
    const hasRule = held !== undefined && held !== null;
    // The rule the builder holds: drawn by "who sees it", and read by Apply as it is at the moment of the press.
    const [current, setCurrent] = useState<StoredValue | null>(held ?? null);
    const latest = useRef<StoredValue | null>(held ?? null);
    const hearRule = (text: string): void => {
        const read = ruleFromBuilder(text);
        if (read.ok) {
            latest.current = read.rule;
            setCurrent(read.rule);
        }
    };
    const builder = useRuleBuilder(
        props.builders, standing, builderValue(held),
        t('editor.rule.showOnlyWhen'), t('editor.rule.builder.preview'), hearRule, props.logger
    );
    const ready = builder.standing === 'ready';

    const apply = (): void => {
        if (!ready) {
            return;
        }
        const value = latest.current;
        const rule = readRule(value ?? undefined);
        if (value !== null && rule !== null && hasCompleteCondition(rule)) {
            onEdit({ kind: 'setField', change: { partId: part.id, field, value } });
        } else if (hasRule) {
            onEdit({ kind: 'clearField', partId: part.id, field });
        }
        onClose();
    };
    const remove = (): void => {
        onEdit({ kind: 'clearField', partId: part.id, field });
        onClose();
    };

    return (
        <div class="mega-menu-rule-drawer">
            <Drawer
                title={t('editor.rule.drawerTitle', heading.name)}
                aside={<span class="mega-menu-editor__drawer-text">{heading.bar} · {version}</span>}
                onClose={onClose}
                actions={(
                    <>
                        {hasRule && <Button variant="link" onClick={remove}>{t('editor.rule.remove')}</Button>}
                        <span class="mega-menu-editor__drawer-actions">
                            <Button variant="quiet" onClick={onClose}>{t('editor.rule.cancel')}</Button>
                            <Button variant="primary" iconEnd="check" onClick={apply} disabled={!ready}>
                                {t('editor.rule.apply')}
                            </Button>
                        </span>
                    </>
                )}
            >
                <div class="mega-menu-rule-drawer__body">
                    {builder.standing === 'loading' ? (
                        <p class="mega-menu-rule-drawer__loading" role="status">{t('editor.rule.builder.loading')}</p>
                    ) : null}
                    {builder.standing === 'failed' ? (
                        <Notice tone="error">{t('editor.rule.builder.failed')}</Notice>
                    ) : null}
                    <div ref={builder.host} class="mega-menu-rule-drawer__builder" />
                    <WhoSeesIt
                        rule={current}
                        vocabulary={standing.kind === 'read' ? standing.setup.vocabulary : NO_VOCABULARY}
                        seeing={props.seeing.seeing}
                        pages={props.seeing.pages}
                        startPage={props.seeing.startPage}
                        storeId={props.seeing.storeId}
                        today={props.seeing.today}
                        timers={props.seeing.timers}
                        logger={props.logger}
                    />
                    <Notice tone="info" icon="devices" muted>
                        <strong>{t('editor.rule.screen.title')}</strong> {t('editor.rule.screen.text')}
                    </Notice>
                </div>
            </Drawer>
        </div>
    );
}
