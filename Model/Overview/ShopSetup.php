<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuApi\Api\Click\ClickConsentStatusInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickSettingsInterface;
use Hryvinskyi\MegaMenuApi\Api\Config\LeftOutLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\Config\MenuLoadingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;

class ShopSetup
{
    /**
     * @param ClickSettingsInterface $clicks
     * @param SuggestionsInterface $suggestions
     * @param MenuLoadingInterface $loading
     * @param LeftOutLinksInterface $links
     * @param ClickConsentStatusInterface $consent
     */
    public function __construct(
        private readonly ClickSettingsInterface $clicks,
        private readonly SuggestionsInterface $suggestions,
        private readonly MenuLoadingInterface $loading,
        private readonly LeftOutLinksInterface $links,
        private readonly ClickConsentStatusInterface $consent
    ) {
    }

    /**
     * Describe the effective settings for this view and menu.
     *
     * @param int $store
     * @param string $pictures
     * @return list<array{label:string,value:string}>
     */
    public function rows(int $store, string $pictures): array
    {
        $counted = $this->consent->requiresConsent($store) ? __('Counted, only with consent') : __('Counted');
        $loaded = $pictures !== '' ? $pictures : $this->loading->getPictures($store);

        return [
            [
                'label' => (string)__('Clicks'),
                'value' => (string)($this->clicks->enabled($store) ? $counted : __('Not counted')),
            ],
            [
                'label' => (string)__('AI Models'),
                'value' => $this->models(),
            ],
            [
                'label' => (string)__('Pictures in panels'),
                'value' => (string)($loaded === MenuDesignInterface::PICTURES_OPEN
                    ? __('Loaded when a panel opens')
                    : __('Loaded with the page')),
            ],
            [
                'label' => (string)__('A link to something switched off'),
                'value' => (string)($this->links->leavesOutUnavailable()
                    ? __('Left out until it is back')
                    : __('Kept in the menu')),
            ],
        ];
    }

    /**
     * Whether a model can be asked for suggestions, and what stops one that is connected
     *
     * @return string
     */
    private function models(): string
    {
        if ($this->suggestions->modelAvailable()) {
            return (string)__('Connected');
        }
        $status = $this->suggestions->status();
        if (!$status['available']) {
            return (string)__('Not connected');
        }

        return (string)(($status['exhausted'] ?? false)
            ? __('Connected, but this month’s budget is spent')
            : __('Connected, but switched off for suggestions'));
    }
}
