<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftContentReader;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidDesignException;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuDesignReaderInterface;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuPlacementFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * What the editor sends of a draft — the printed tree, the Design and the placement — is read into one draft content:
 * the tree through the engine's parser and the Design through the engine's reader, at the path `design` of the body,
 * and the placement as it was sent
 *
 * A tree or a Design the engine will not read is refused with the path of the fault, so a save and a preview answer
 * the same refusal for the same draft. The placement is not checked here.
 */
class DraftContentReaderTest extends TestCase
{
    private const PRINTED = '{"v":1,"kids":[{"id":"i_a","k":"item","link":{"k":"none"}}]}';
    private const DESIGN = ['hl' => '#7a4b1f', 'bottom' => true];

    public function testTheTreeTheDesignAndThePlacementAreReadIntoOneDraftContent(): void
    {
        $tree = $this->createStub(TreeInterface::class);
        $parser = $this->createStub(TreeParserInterface::class);
        $parser->method('parse')->willReturnMap([[self::PRINTED, $tree]]);
        $design = $this->createStub(MenuDesignInterface::class);
        $designs = $this->createStub(MenuDesignReaderInterface::class);
        $designs->method('read')->willReturnMap([[self::DESIGN, 'design', $design]]);

        $content = $this->reader($parser, $designs)->read(
            self::PRINTED,
            self::DESIGN,
            ['place' => 'manual', 'storeIds' => [2]]
        );

        self::assertSame(
            [$tree, $design, 'manual', [2]],
            [
                $content->getTree(),
                $content->getDesign(),
                $content->getPlacement()?->getPlace(),
                $content->getPlacement()?->getStoreIds(),
            ]
        );
    }

    /**
     * @return array<string, array{\Throwable, bool, class-string<\Throwable>, string}>
     */
    public static function refusals(): array
    {
        return [
            'a tree the engine will not read' => [
                new InvalidTreeException(__('The field "ident" is required.'), 'kids[0].ident'),
                true,
                InvalidTreeException::class,
                'kids[0].ident',
            ],
            'a Design the engine will not read' => [
                new InvalidDesignException(__('The accent is no colour.'), 'design.hl'),
                false,
                InvalidDesignException::class,
                'design.hl',
            ],
        ];
    }

    /**
     * @param \Throwable $refusal
     * @param bool $byTheParser Whether the parser refuses, or the Design reader
     * @param class-string<\Throwable> $class
     * @param string $path
     */
    #[DataProvider('refusals')]
    public function testWhatTheEngineWillNotReadIsRefusedWithThePathOfTheFault(
        \Throwable $refusal,
        bool $byTheParser,
        string $class,
        string $path
    ): void {
        $parser = $this->createStub(TreeParserInterface::class);
        $designs = $this->createStub(MenuDesignReaderInterface::class);
        if ($byTheParser) {
            $parser->method('parse')->willThrowException($refusal);
        } else {
            $parser->method('parse')->willReturn($this->createStub(TreeInterface::class));
            $designs->method('read')->willThrowException($refusal);
        }

        try {
            $this->reader($parser, $designs)->read(self::PRINTED, ['hl' => 'red'], ['place' => 'manual', 'storeIds' => []]);
            self::fail('A draft the engine will not read was read.');
        } catch (InvalidTreeException | InvalidDesignException $refused) {
            self::assertSame([$class, $path], [$refused::class, $refused->getPath()]);
        }
    }

    /**
     * The reader over the engine a test gives it, with content and placement factories that hold what they are given
     *
     * @param TreeParserInterface $parser
     * @param MenuDesignReaderInterface $designs
     * @return DraftContentReader
     */
    private function reader(TreeParserInterface $parser, MenuDesignReaderInterface $designs): DraftContentReader
    {
        $contents = $this->createStub(DraftContentFactoryInterface::class);
        $contents->method('create')->willReturnCallback(
            function (
                TreeInterface $tree,
                MenuDesignInterface $design,
                ?MenuPlacementInterface $placement = null
            ): DraftContentInterface {
                $content = $this->createStub(DraftContentInterface::class);
                $content->method('getTree')->willReturn($tree);
                $content->method('getDesign')->willReturn($design);
                $content->method('getPlacement')->willReturn($placement);

                return $content;
            }
        );
        $placements = $this->createStub(MenuPlacementFactoryInterface::class);
        $placements->method('create')->willReturnCallback(
            function (string $place, array $storeIds): MenuPlacementInterface {
                $placement = $this->createStub(MenuPlacementInterface::class);
                $placement->method('getPlace')->willReturn($place);
                $placement->method('getStoreIds')->willReturn($storeIds);

                return $placement;
            }
        );

        return new DraftContentReader($contents, $parser, $designs, $placements);
    }
}
