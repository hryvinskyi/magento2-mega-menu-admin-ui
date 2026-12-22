/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Icon, linkTo, Panel, usePage, withParam } from '@hryvinskyi/admin-ui';
import { useRuler } from '../shared/measures.ts';
import type { Data, Document } from './document.ts';
import type { Report } from './domain/report.ts';
import { useFormat } from './format.ts';
import { hintsOf } from './wording/hints.ts';

function Ahead({ href, label }: { href: string; label: string }) {
    return <a class="hui-button hui-button--link hui-button--anchor" href={href}>
        {label}<Icon name="arrow_forward" size={14} /></a>;
}

const Note = ({ title, text }: { title: string; text: string }) => <div class="mmc-fact"><strong>{title}</strong>{text}</div>;

interface Props {
    readonly report: Report;
    readonly data: Data;
    readonly views: Document['stores'];
    readonly settings: string | null;
}

export function Aside({ report, data: { bars, fonts, ideas, menu, store }, views, settings }: Props) {
    const words = useFormat();
    const { t } = words;
    const { link } = usePage();
    const ruler = useRuler(fonts);
    const hints = hintsOf({ report, bars, ideas: ideas?.items ?? [], views, ruler }, words);
    const chosen = Object.entries({ menu, store: ideas?.store ?? store });
    const suggestions = link(chosen.reduce((to, [name, value]) => (value === null ? to : withParam(to, name, String(value))),
        linkTo('hryvinskyi_mega_menu/suggestions/index')));
    return <>
        <Panel title={t('clicks.facts')} icon="shield">
            <Note title={t('clicks.privacy')} text={t('clicks.privacyNote')} />
            <Note title={t('clicks.complete')} text={t(report.today ? 'clicks.completeToday' : 'clicks.completeNote')} />
            <Note title={t('clicks.consent')} text={t('clicks.consentNote')} />
            {settings && <Ahead href={settings} label={t('clicks.settings')} />}
        </Panel>
        {hints.length > 0 && <Panel title={t('clicks.hints')} icon="lightbulb">
            {hints.map(hint => <Note key={hint.title} {...hint} />)}
            {suggestions && <Ahead href={suggestions} label={t('clicks.ideas')} />}
        </Panel>}
    </>;
}
