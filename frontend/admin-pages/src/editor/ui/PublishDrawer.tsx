/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { useKit, usePage, type Logger, type StoreView } from '@hryvinskyi/admin-ui';
import { changesInWords } from '../../shared/changes-in-words.ts';
import { FailedChecks, PublicationDrawer, ScheduleDrawer } from '../../shared/ScheduleDrawer.tsx';
import { campaignsWait, shopTime } from '../../shared/scheduling.ts';
import type { EditorFacts } from '../adapters/editor-document.ts';
import type { changedSettings, DraftOnScreen } from '../application/editor-state.ts';
import type { Campaigns } from '../application/ports.ts';
import type { RuleVocabulary } from '../domain/display-rule.ts';
import { linkedIn } from '../domain/linked-things.ts';
import type { CheckSummary } from './check-words.ts';
import { PUBLISH_ID } from './HeaderActions.tsx';
import { useLinked } from './linked-naming.ts';
import { sentenceWords } from './rule-words.ts';
import { useVersionWrite, type Versions } from './use-versions.ts';

interface PublishDrawerProps {
    readonly facts: EditorFacts;
    readonly draft: DraftOnScreen;
    readonly settings: ReturnType<typeof changedSettings>;
    readonly stores: readonly StoreView[];
    readonly versions: Versions;
    readonly campaigns: Campaigns | undefined;
    readonly vocabulary: RuleVocabulary;
    readonly storeCode: string;
    readonly summary: CheckSummary | null;
    readonly onPublish: (at: string | undefined, note: string) => void;
    readonly onClose: () => void;
    readonly logger: Logger;
}

export function PublishDrawer(props: PublishDrawerProps): JSX.Element {
    const { stores, summary, versions, draft, facts, campaigns, onClose } = props;
    const { live, pending } = versions;
    const opened = draft.version ?? versions.opened;
    const { translator } = usePage();
    const { t } = translator;
    const { locale } = useKit();
    const linked = useLinked();
    const base = draft.comparisonBase;
    const views = [versions.lookingAt, ...facts.menu.storeIds];
    const write = useVersionWrite(props.logger);
    const changes = changesInWords(draft.changes ?? { tree: [], design: [] }, {
        before: base ? { tree: base.tree, linked: base.linked ? linkedIn(base.linked, views) : linked } : undefined,
        after: { tree: draft.tree, linked: draft.linked ? linkedIn(draft.linked, views) : linked },
        placementChanged: props.settings.placement,
        parts: facts.descriptions.parts, storeCode: props.storeCode, words: translator,
        vocabulary: props.vocabulary, sentence: sentenceWords(translator, locale, shopTime(facts.now.at, facts.zone)),
    });
    const common = {
        menu: facts.menu.name, reach: { placement: draft.savedPlacement, stores },
        changes, versions: versions.versions, zone: facts.zone, now: facts.now, returnFocusId: PUBLISH_ID,
        checks: !!summary?.errors && <FailedChecks onLeave={onClose}
            says={translator.tn('schedule.checks', summary.errors)}
            checks={summary.rows.filter(row => row.tone === 'error')} />,
        onClose: () => { if (!write.busy) onClose(); },
    };
    if (opened.kind === 'campaign') {
        return <ScheduleDrawer {...common} campaign={opened} waits={campaignsWait(live, pending)} busy={write.busy} failure={write.failure && t(write.failure)}
            onSchedule={(dates, note) => {
                if (!campaigns) return;
                write.run(signal => campaigns.scheduleCampaign({
                    ...dates, version: opened.id, revision: draft.revision, ...(note === undefined ? {} : { note }),
                }, signal), answer => {
                    if (answer.kind !== 'scheduled') return answer.kind === 'stale' ? 'editor.save.stale' : 'schedule.invalid';
                    onClose();
                    versions.accept(answer.version);
                    return null;
                });
            }} />;
    }
    if (props.settings.design) changes.push({ kind: 'changed', title: t('editor.publish.design'), detail: '' });
    return <PublicationDrawer {...common} pending={pending} headers={draft.headers ?? facts.headers}
        first={live ? null : { tree: draft.tree, topCategories: facts.topCategories }}
        disabled={!!live && !draft.changed && !changes.length} onPublish={props.onPublish} />;
}
