<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorFilterValues;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FilterValueInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\FilterValuesInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use PHPUnit\Framework\TestCase;

class EditorFilterValuesTest extends TestCase
{
    public function testTheChosenAttributeInOneCategoryCarriesItsStoreLabelAndListedCount(): void
    {
        $value = $this->createStub(FilterValueInterface::class);
        $value->method('getLabel')->willReturn('Rot');
        $value->method('getCount')->willReturn(4);
        $filters = $this->createStub(FilterValuesInterface::class);
        $filters->method('of')->willReturnMap([[3, 12, 'color', [$value]]]);
        $editor = new EditorFilterValues($this->createStub(MenuVersionsInterface::class), $filters);

        self::assertSame(['values' => [['label' => 'Rot', 'count' => 4]]], $editor->of(7, 3, 12, 'color'));
    }
}
