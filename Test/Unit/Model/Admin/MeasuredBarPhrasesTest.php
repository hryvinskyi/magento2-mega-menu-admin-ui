<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Admin;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;
use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\MeasuredBarPhrases;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ClicksPhrases;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorPhrases;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusPhrases;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\OverviewPhrases;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\SuggestionsPhrases;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class MeasuredBarPhrasesTest extends TestCase
{
    /** @return array<string,array{class-string<PagePhrasesInterface>}> */
    public static function pages(): array
    {
        return [
            'Overview' => [OverviewPhrases::class],
            'Menus' => [MenusPhrases::class],
            'the editor' => [EditorPhrases::class],
            'Suggestions' => [SuggestionsPhrases::class],
            'Clicks' => [ClicksPhrases::class],
        ];
    }

    /** @param class-string<PagePhrasesInterface> $page */
    #[DataProvider('pages')]
    public function testEveryPageThatMeasuresABarCanSayItsWidthIsAnEstimate(string $page): void
    {
        $plurals = self::createStub(PluralPhrasesInterface::class);
        $bar = new MeasuredBarPhrases();
        $phrases = [
            OverviewPhrases::class => new OverviewPhrases(new EditorPhrases($plurals, $bar), $bar),
            MenusPhrases::class => new MenusPhrases($plurals, $bar),
            EditorPhrases::class => new EditorPhrases($plurals, $bar),
            SuggestionsPhrases::class => new SuggestionsPhrases($plurals, $bar),
            ClicksPhrases::class => new ClicksPhrases($bar),
        ];

        self::assertStringEndsWith('is an estimate.', $phrases[$page]->getPhrases()['bar.estimated'] ?? '');
    }
}
