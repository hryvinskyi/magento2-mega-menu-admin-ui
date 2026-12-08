<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\GroupLinks;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\NewPartInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\CategoryGroupConversionInterface;
use PHPUnit\Framework\TestCase;

/**
 * The links a category group becomes, as the screen reads them: every part's fields travel as a JSON object, the
 * empty set of them included, since the screen reads a list there as no record at all
 */
class GroupLinksTest extends TestCase
{
    public function testAPartWithNoFieldsOfItsOwnTravelsAsAnEmptyObjectAndNotAsAnEmptyList(): void
    {
        $link = $this->part('link', ['link' => ['k' => 'cat', 'id' => 5]]);
        $conversion = $this->createStub(CategoryGroupConversionInterface::class);
        $conversion->method('linksOf')->willReturn($this->part('links', [], [$link]));

        $answer = (new GroupLinks($conversion))->of(7, 'g_bags', 1);

        self::assertSame(
            '{"part":{"k":"links","values":{},"kids":[{"k":"link","values":{"link":{"k":"cat","id":5}},"kids":[]}]}}',
            json_encode($answer, JSON_THROW_ON_ERROR)
        );
    }

    /**
     * @param string $kind
     * @param array<string,mixed> $values
     * @param list<NewPartInterface> $parts
     * @return NewPartInterface
     */
    private function part(string $kind, array $values, array $parts = []): NewPartInterface
    {
        $part = $this->createStub(NewPartInterface::class);
        $part->method('getKind')->willReturn($kind);
        $part->method('getValues')->willReturn($values);
        $part->method('getParts')->willReturn($parts);

        return $part;
    }
}
