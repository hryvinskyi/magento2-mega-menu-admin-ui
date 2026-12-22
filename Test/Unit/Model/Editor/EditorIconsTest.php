<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\IconSetsFake;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorIcons;
use PHPUnit\Framework\TestCase;

/**
 * The icons a person chooses from are answered with what a screen draws them by, a page at a time, from the sets the
 * shop offers and from no other
 */
class EditorIconsTest extends TestCase
{
    public function testASearchAnswersEachIconWithItsDrawingAndHowManyEverySetHasForTheSameWords(): void
    {
        self::assertSame(
            [
                'viewBox' => '0 0 24 24',
                'attributes' => ['fill' => 'none', 'stroke' => 'currentColor'],
                'icons' => [['name' => 'gift', 'paths' => ['M0 0h4']], ['name' => 'gift-card', 'paths' => ['M0 0h9']]],
                'sets' => [
                    ['code' => 'strokes', 'found' => 2],
                    ['code' => 'shapes', 'found' => 1],
                ],
            ],
            $this->icons()->find('strokes', 'gift', 0)
        );
    }

    public function testOneAnswerHoldsAHundredAndTwentyIconsAtMostAndTheNextGoesOnFromWhereItIsAsked(): void
    {
        $many = array_map(static fn (int $number): string => 'icon-' . $number, range(1, 121));
        $sets = new IconSetsFake(['many' => 'Many'], ['many' => $many]);
        $icons = new EditorIcons($sets, $sets);

        self::assertSame(
            [array_slice($many, 0, 120), ['icon-121']],
            [
                array_column($icons->find('many', '', 0)['icons'], 'name'),
                array_column($icons->find('many', '', 120)['icons'], 'name'),
            ]
        );
    }

    public function testOneIconIsAnsweredWithItsDrawingAndANameItsSetLacksWithNone(): void
    {
        self::assertSame(
            [[['name' => 'gift', 'paths' => ['M0 0h4']]], []],
            [$this->icons()->named('strokes', 'gift')['icons'], $this->icons()->named('strokes', 'cat')['icons']]
        );
    }

    public function testASetTheShopHoldsAndDoesNotOfferIsRefusedForASearchAndForOneIcon(): void
    {
        $icons = $this->icons();
        $refused = [];
        $asks = [
            static fn (): array => $icons->find('retired', '', 0),
            static fn (): array => $icons->named('retired', 'gift'),
        ];
        foreach ($asks as $ask) {
            try {
                $ask();
            } catch (InvalidWizardRequestException $refusal) {
                $refused[] = $refusal->getReason();
            }
        }

        self::assertSame(['set', 'set'], $refused);
    }

    /**
     * The icons of a shop that offers two sets and holds a third
     *
     * @return EditorIcons
     */
    private function icons(): EditorIcons
    {
        $sets = new IconSetsFake(
            ['strokes' => 'Line icons', 'shapes' => 'Shapes'],
            ['strokes' => ['gift', 'gift-card', 'house'], 'shapes' => ['gift', 'house'], 'retired' => ['gift']]
        );

        return new EditorIcons($sets, $sets);
    }
}
