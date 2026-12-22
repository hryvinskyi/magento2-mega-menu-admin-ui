<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Config\CheckTimeRule;
use Hryvinskyi\MegaMenuAdminUi\Model\Config\HoverDelayRule;

/**
 * What the settings page says when it is not sent because of what was typed: the sentence under each field, the one
 * the server refuses the same value with, and the sentence over the page for each number of fields
 */
class Corrections
{
    /**
     * @param CheckTimeRule $time
     * @param HoverDelayRule $delay
     * @param PluralPhrasesInterface $plurals
     */
    public function __construct(
        private readonly CheckTimeRule $time,
        private readonly HoverDelayRule $delay,
        private readonly PluralPhrasesInterface $plurals
    ) {
    }

    /**
     * The sentence of each rule the page checks a typed value by
     *
     * @return array{time: string, delay: string}
     */
    public function ofFields(): array
    {
        return ['time' => (string)$this->time->refusal(), 'delay' => (string)$this->delay->refusal()];
    }

    /**
     * The sentence for one refused field, for two, and so on up to every field the page checks
     *
     * @return list<string>
     */
    public function ofPage(): array
    {
        return array_map(
            fn (int $count): string => $this->plurals->sentence(
                $count,
                __('The configuration was not saved. One field needs a correction; it is marked below.'),
                __('The configuration was not saved. %1 fields need a correction; they are marked below.', $count)
            ),
            range(1, count($this->ofFields()))
        );
    }
}
