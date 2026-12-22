<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftContentReader;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftWrites;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\HeaderTakeover;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\RefusedPlacementException;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Exception\MenuRefusedException;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRefusal;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuDesignReaderInterface;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuPlacementFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingOutlookInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use PHPUnit\Framework\TestCase;

/**
 * The save of the editor hands the engine, in one draft, the tree it was sent, the Design it was sent read by the
 * engine's own reader, and the placement it was sent, against the revision the editor read with that tree and as the
 * admin signed in; it answers the revision the next save must carry and the headers a publish would now take
 *
 * The revision is never left out: the screen saves by itself, so a save that forgot it would overwrite whatever
 * another admin had saved meanwhile. A draft the reader refuses is not saved at all (the reader's own refusals are
 * DraftContentReaderTest's), and a placement the engine refuses is reported as the editor's own refused placement,
 * with the path of the value. The headers are asked for once the draft is saved, because they follow the placement
 * it now holds.
 */
class DraftWritesTest extends TestCase
{
    private const MENU = 7;
    private const PRINTED = '{"v":1,"kids":[{"id":"i_a","k":"item","link":{"k":"none"}}]}';
    private const DESIGN = ['hl' => '#7a4b1f', 'bottom' => true];
    private const PLACEMENT = ['place' => 'manual', 'storeIds' => [2]];

    public function testTreeDesignAndPlacementAreSavedAsOneDraftAndTheAnswerSaysWhatAPublishWouldNowTake(): void
    {
        $tree = $this->createStub(TreeInterface::class);
        $parser = $this->createStub(TreeParserInterface::class);
        $parser->method('parse')->willReturn($tree);
        $design = $this->createStub(MenuDesignInterface::class);
        $reader = $this->createStub(MenuDesignReaderInterface::class);
        $reader->method('read')->willReturnMap([[self::DESIGN, 'design', $design]]);
        $saved = false;
        $editing = $this->createMock(VersionEditingInterface::class);
        $editing->expects(self::once())->method('saveDraft')
            ->with(
                self::MENU,
                self::callback(
                    static fn (DraftContentInterface $draft): bool => $draft->getTree() === $tree
                        && $draft->getDesign() === $design
                        && $draft->getPlacement()?->getPlace() === 'manual'
                        && $draft->getPlacement()->getStoreIds() === [2]
                ),
                'anna',
                3
            )
            ->willReturnCallback(function () use (&$saved): VersionInterface {
                $saved = true;

                return $this->draft(4);
            });
        $outlook = $this->createStub(PublishingOutlookInterface::class);
        $outlook->method('headersTakenBy')->willReturnCallback(
            static function () use (&$saved): array {
                return $saved ? [2] : [];
            }
        );

        $answer = $this->writes($parser, $editing, $reader, $outlook)
            ->save(self::MENU, self::PRINTED, self::DESIGN, self::PLACEMENT, 3);

        self::assertSame(
            ['revision' => 4, 'headers' => [['storeId' => 2, 'heldBy' => ['id' => 9, 'name' => 'Trade menu']]]],
            $answer
        );
    }

    public function testATreeTheEngineWillNotReadIsNotSavedAtAll(): void
    {
        $parser = $this->createStub(TreeParserInterface::class);
        $parser->method('parse')->willThrowException(
            new InvalidTreeException(__('The field "ident" is required.'), 'kids[0].ident')
        );
        $editing = $this->createMock(VersionEditingInterface::class);
        $editing->expects(self::never())->method('saveDraft');

        $this->expectException(InvalidTreeException::class);

        $this->writes($parser, $editing)->save(
            self::MENU,
            '{"v":1,"kids":[{"id":"b_1","k":"cms"}]}',
            self::DESIGN,
            self::PLACEMENT,
            3
        );
    }

    public function testAPlacementTheEngineRefusesIsReportedAsARefusedPlacementWithThePathOfTheValue(): void
    {
        $parser = $this->createStub(TreeParserInterface::class);
        $parser->method('parse')->willReturn($this->createStub(TreeInterface::class));
        $editing = $this->createStub(VersionEditingInterface::class);
        $editing->method('saveDraft')->willThrowException(new MenuRefusedException(
            __('A menu for the header needs at least one store view.'),
            MenuRefusal::NoStoreView,
            path: 'placement.stores'
        ));

        try {
            $this->writes($parser, $editing)->save(
                self::MENU,
                self::PRINTED,
                self::DESIGN,
                ['place' => 'header', 'storeIds' => []],
                3
            );
            self::fail('A refused placement was saved.');
        } catch (RefusedPlacementException $refusal) {
            self::assertSame('placement.stores', $refusal->getPath());
        }
    }

    /**
     * The save of the editor over the engine a test gives it, as the admin "anna"; menu 9, "Trade menu", holds the
     * header of store view 2
     *
     * @param TreeParserInterface $parser
     * @param VersionEditingInterface $editing
     * @param MenuDesignReaderInterface|null $reader
     * @param PublishingOutlookInterface|null $outlook
     * @return DraftWrites
     */
    private function writes(
        TreeParserInterface $parser,
        VersionEditingInterface $editing,
        ?MenuDesignReaderInterface $reader = null,
        ?PublishingOutlookInterface $outlook = null
    ): DraftWrites {
        $admin = $this->createStub(SignedInAdmin::class);
        $admin->method('userName')->willReturn('anna');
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
        $holders = $this->createStub(HeaderPlacementInterface::class);
        $holders->method('menuIdOf')->willReturnMap([[2, 9]]);
        $trade = $this->createStub(MenuInterface::class);
        $trade->method('getName')->willReturn('Trade menu');
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('get')->willReturnMap([[9, $trade]]);

        return new DraftWrites(
            $editing,
            new DraftContentReader(
                $contents,
                $parser,
                $reader ?? $this->createStub(MenuDesignReaderInterface::class),
                $placements
            ),
            new HeaderTakeover($outlook ?? $this->createStub(PublishingOutlookInterface::class), $holders, $menus),
            $admin
        );
    }

    /**
     * The draft the engine answers a save with
     *
     * @param int $revision
     * @return VersionInterface
     */
    private function draft(int $revision): VersionInterface
    {
        $draft = $this->createStub(VersionInterface::class);
        $draft->method('getRevision')->willReturn($revision);

        return $draft;
    }
}
