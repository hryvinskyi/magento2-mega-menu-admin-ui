<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\ShopSetup;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickConsentStatusInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickSettingsInterface;
use Hryvinskyi\MegaMenuApi\Api\Config\LeftOutLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\Config\MenuLoadingInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * How the shop is set up, in the words of the page
 */
class ShopSetupTest extends TestCase
{
    /**
     * Whether a store view counts clicks and whether the policy it serves asks for consent, whether a model is
     * connected, when the menu loads its pictures, whether links to what is switched off are left out, and what
     * the page then says
     *
     * @return array<string, array{bool, bool, string, string, bool, list<string>}>
     */
    public static function setups(): array
    {
        return [
            'as installed, with a consent policy' => [
                true, true, 'asked', 'open', true,
                [
                    'Counted, only with consent', 'Connected', 'Loaded when a panel opens',
                    'Left out until it is back',
                ],
            ],
            'counted without asking, no model, pictures with the page, links kept' => [
                true, false, 'none', 'page', false,
                ['Counted', 'Not connected', 'Loaded with the page', 'Kept in the menu'],
            ],
            'a policy asks for consent, but nothing is counted' => [
                false, true, 'spent', '', true,
                [
                    'Not counted', 'Connected, but this month’s budget is spent', 'Loaded when a panel opens',
                    'Left out until it is back',
                ],
            ],
            'a model is there, and the settings leave it out' => [
                false, false, 'off', '', true,
                [
                    'Not counted', 'Connected, but switched off for suggestions', 'Loaded when a panel opens',
                    'Left out until it is back',
                ],
            ],
        ];
    }

    /**
     * @param bool $counted
     * @param bool $consent
     * @param string $model Whether it is `asked`, `spent`, `off`, or there is `none`
     * @param string $pictures Empty for a menu that follows the shop's setting, which loads them with the panel
     * @param bool $leftOut
     * @param list<string> $said
     */
    #[DataProvider('setups')]
    public function testEachSettingIsToldInWords(
        bool $counted,
        bool $consent,
        string $model,
        string $pictures,
        bool $leftOut,
        array $said
    ): void {
        $clicks = $this->createStub(ClickSettingsInterface::class);
        $clicks->method('enabled')->willReturnMap([[1, $counted]]);
        $policy = $this->createStub(ClickConsentStatusInterface::class);
        $policy->method('requiresConsent')->willReturnMap([[1, $consent]]);
        $rows = (new ShopSetup(
            $clicks,
            $this->createConfiguredStub(SuggestionsInterface::class, [
                'modelAvailable' => $model === 'asked',
                'status' => [
                    'available' => $model !== 'none', 'model' => '', 'budget' => '', 'spent' => '',
                    'exhausted' => $model === 'spent',
                ],
            ]),
            $this->createConfiguredStub(MenuLoadingInterface::class, ['getPictures' => 'open']),
            $this->createConfiguredStub(LeftOutLinksInterface::class, ['leavesOutUnavailable' => $leftOut]),
            $policy
        ))->rows(1, $pictures);

        self::assertSame(
            array_combine(['Clicks', 'AI Models', 'Pictures in panels', 'A link to something switched off'], $said),
            array_column($rows, 'value', 'label')
        );
    }
}
