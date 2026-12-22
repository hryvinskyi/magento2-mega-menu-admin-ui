<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Settings;

use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\ModelsLine;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\ProviderInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Magento\Framework\Phrase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** @phpstan-import-type Status from ProviderInterface */
class ModelsLineTest extends TestCase
{
    private const READY = ['available' => true, 'model' => 'sample', 'budget' => '', 'spent' => '$0.08'];

    /** @return array<string,array{Status,bool,list<string>}> */
    public static function states(): array
    {
        return [
            'nothing to ask' => [
                ['available' => false, 'model' => 'old', 'budget' => '$9', 'spent' => '$3'], false,
                ['No model is available for menu suggestions.'],
            ],
            'a budget of its own' => [
                ['budget' => '$2.00'] + self::READY, true,
                ['Set up: sample. Mega Menu may spend $2.00 a month; $0.08 is spent.'],
            ],
            'no budget of its own' => [self::READY, true, ['Set up: sample. $0.08 is spent this month.']],
            'a budget, and a model chosen elsewhere' => [
                ['model' => '', 'budget' => '$2.00'] + self::READY, true,
                ['Set up. Mega Menu may spend $2.00 a month; $0.08 is spent.'],
            ],
            'neither a budget nor a known model' => [
                ['model' => ''] + self::READY, true, ['Set up. $0.08 is spent this month.'],
            ],
            'a provider that does not count' => [['spent' => ''] + self::READY, true, ['Set up: sample.']],
            'a provider that says neither' => [['model' => '', 'spent' => ''] + self::READY, true, ['Set up.']],
            'a call without a known price' => [
                ['unpriced' => 1] + self::READY, true,
                ['Set up: sample. $0.08 is spent this month.', '1 call without a known price is not in this sum.'],
            ],
            'calls without a known price' => [
                ['unpriced' => 4] + self::READY, true,
                ['Set up: sample. $0.08 is spent this month.', '4 calls without a known price are not in this sum.'],
            ],
            'a spent budget' => [
                ['budget' => '$0.08', 'exhausted' => true] + self::READY, false,
                [
                    'Set up: sample. Mega Menu may spend $0.08 a month; $0.08 is spent.',
                    'Nothing more is asked until next month.',
                ],
            ],
            'switched off' => [self::READY, false, [
                'Set up: sample. $0.08 is spent this month.', 'Model suggestions are off in the saved settings.',
            ]],
        ];
    }

    /**
     * @param Status $status
     * @param list<string> $expected
     */
    #[DataProvider('states')]
    public function testTheRowSaysWhatIsSetUpWhatItMaySpendAndWhyNothingIsAsked(
        array $status,
        bool $asked,
        array $expected
    ): void {
        $service = $this->createStub(SuggestionsInterface::class);
        $service->method('status')->willReturn($status);
        $service->method('modelAvailable')->willReturn($asked);
        $plurals = $this->createStub(PluralPhrasesInterface::class);
        $plurals->method('sentence')->willReturnCallback(
            static fn (int|float $count, Phrase $one, Phrase $other): string => (string)($count === 1 ? $one : $other)
        );
        $line = new ModelsLine($service, $plurals);

        self::assertSame([$expected, $status['available']], [$line->lines(null, null), $line->isSetUp()]);
    }
}
