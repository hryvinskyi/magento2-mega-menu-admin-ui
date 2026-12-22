<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\ProviderInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;

/**
 * The "AI Models" row: whether a model can draft suggestions, which one, what it may spend and what is spent
 *
 * It is set up when a provider of models is available, whether or not the shop lets it draft.
 *
 * @phpstan-import-type Status from ProviderInterface
 */
class ModelsLine implements StatusLineInterface, SetUpInterface
{
    /**
     * @param SuggestionsInterface $suggestions
     * @param PluralPhrasesInterface $plurals
     */
    public function __construct(
        private readonly SuggestionsInterface $suggestions,
        private readonly PluralPhrasesInterface $plurals
    ) {
    }

    /**
     * @inheritDoc
     */
    public function isSetUp(): bool
    {
        return $this->suggestions->status()['available'];
    }

    /**
     * @inheritDoc
     */
    public function lines(?int $websiteId, ?int $storeId): array
    {
        $status = $this->suggestions->status();
        if (!$status['available']) {
            return [(string)__('No model is available for menu suggestions.')];
        }

        $lines = [$this->setUp($status)];
        $unpriced = $status['unpriced'] ?? 0;
        if ($unpriced > 0) {
            $lines[] = $this->plurals->sentence(
                $unpriced,
                __('%1 call without a known price is not in this sum.', $unpriced),
                __('%1 calls without a known price are not in this sum.', $unpriced)
            );
        }
        if ($status['exhausted'] ?? false) {
            $lines[] = (string)__('Nothing more is asked until next month.');
        } elseif (!$this->suggestions->modelAvailable()) {
            $lines[] = (string)__('Model suggestions are off in the saved settings.');
        }

        return $lines;
    }

    /**
     * Say which model is set up and what the month costs, leaving out what the provider does not tell
     *
     * @param Status $status
     * @return string
     */
    private function setUp(array $status): string
    {
        ['model' => $model, 'budget' => $budget, 'spent' => $spent] = $status;

        return (string)match (true) {
            $budget !== '' && $model !== '' =>
                __('Set up: %1. Mega Menu may spend %2 a month; %3 is spent.', $model, $budget, $spent),
            $budget !== '' => __('Set up. Mega Menu may spend %1 a month; %2 is spent.', $budget, $spent),
            $spent !== '' && $model !== '' => __('Set up: %1. %2 is spent this month.', $model, $spent),
            $spent !== '' => __('Set up. %1 is spent this month.', $spent),
            $model !== '' => __('Set up: %1.', $model),
            default => __('Set up.'),
        };
    }
}
