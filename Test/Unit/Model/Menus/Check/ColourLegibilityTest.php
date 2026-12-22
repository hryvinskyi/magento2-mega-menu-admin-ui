<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus\Check;

use Hryvinskyi\MegaMenu\Model\Storefront\Contrast;
use Hryvinskyi\MegaMenu\Model\Tree\Tree;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Check\AccentLegibility;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Check\ColourReadings;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Check\OwnColourLegibility;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\DraftCheckCases;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\CheckSubjectInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use PHPUnit\Framework\Attributes\DataProviderExternal;
use PHPUnit\Framework\TestCase;

/**
 * The colours of a saved draft that need a look, in the cases the editor finds them in as well
 *
 * @phpstan-import-type ColourCase from DraftCheckCases
 */
class ColourLegibilityTest extends TestCase
{
    /**
     * @param ColourCase $case
     * @return void
     */
    #[DataProviderExternal(DraftCheckCases::class, 'colours')]
    public function testTheListFindsTheColoursTheEditorFinds(array $case): void
    {
        $readings = new ColourReadings($this->families($case['families']), new Contrast());
        $subject = $this->subject($case);
        $findings = [
            ...(new AccentLegibility($readings, new CheckFixture()))->findings($subject),
            ...(new OwnColourLegibility($readings, new CheckFixture()))->findings($subject),
        ];

        self::assertSame($case['findings'], array_values(array_map(
            static fn (FindingInterface $finding): array => [$finding->getCode(), $finding->getPartId()],
            array_filter(
                $findings,
                static fn (FindingInterface $finding): bool => $finding->getTone() === FindingTone::Error
            )
        )));
    }

    /**
     * A draft of the case, checked for one store view of each of its theme families
     *
     * @param ColourCase $case
     * @return CheckSubjectInterface
     */
    private function subject(array $case): CheckSubjectInterface
    {
        $design = $this->createStub(MenuDesignInterface::class);
        $design->method('getAccent')->willReturn($case['accent']);
        $content = $this->createStub(DraftContentInterface::class);
        $content->method('getTree')->willReturn(new Tree(DraftCheckCases::parts($case['parts'])));
        $content->method('getDesign')->willReturn($design);
        $subject = $this->createStub(CheckSubjectInterface::class);
        $subject->method('getContent')->willReturn($content);
        $subject->method('getStoreIds')->willReturn(array_keys($case['families']));

        return $subject;
    }

    /**
     * @param list<array{ink: string, bar: string, panel: string, soft: string, accent: string}> $colours
     * @return ThemeFamiliesInterface The family of each store view, by its place in the list
     */
    private function families(array $colours): ThemeFamiliesInterface
    {
        $families = $this->createStub(ThemeFamiliesInterface::class);
        $families->method('ofStore')->willReturnCallback(function (int $storeId) use ($colours): ThemeFamilyInterface {
            $family = $this->createStub(ThemeFamilyInterface::class);
            $family->method('getCode')->willReturn('family-' . $storeId);
            $family->method('getColours')->willReturn($colours[$storeId]);

            return $family;
        });

        return $families;
    }
}
