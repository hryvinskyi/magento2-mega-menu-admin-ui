<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftWrites;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use PHPUnit\Framework\TestCase;

/**
 * The save of the editor hands the engine the tree it was sent, the revision the editor read with that tree and the
 * admin signed in, and answers the revision the next save must carry
 *
 * The revision is never left out: the screen saves by itself, so a save that forgot it would overwrite whatever
 * another admin had saved meanwhile. A tree the engine will not read is not saved at all.
 */
class DraftWritesTest extends TestCase
{
    private const MENU = 7;
    private const PRINTED = '{"v":1,"kids":[{"id":"i_a","k":"item","link":{"k":"none"}}]}';

    public function testTheTreeIsSavedAgainstTheRevisionTheEditorReadAndTheNextOneIsAnswered(): void
    {
        $tree = $this->createStub(TreeInterface::class);
        $parser = $this->createStub(TreeParserInterface::class);
        $parser->method('parse')->willReturn($tree);
        $editing = $this->createMock(VersionEditingInterface::class);
        $editing->expects(self::once())->method('saveDraft')
            ->with(self::MENU, $tree, 'anna', 3)
            ->willReturn($this->draft(4));

        $answer = $this->writes($parser, $editing)->save(self::MENU, self::PRINTED, 3);

        self::assertSame(['revision' => 4], $answer);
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

        $this->writes($parser, $editing)->save(self::MENU, '{"v":1,"kids":[{"id":"b_1","k":"cms"}]}', 3);
    }

    /**
     * The save of the editor over the engine a test gives it, as the admin "anna"
     *
     * @param TreeParserInterface $parser
     * @param VersionEditingInterface $editing
     * @return DraftWrites
     */
    private function writes(TreeParserInterface $parser, VersionEditingInterface $editing): DraftWrites
    {
        $admin = $this->createStub(SignedInAdmin::class);
        $admin->method('userName')->willReturn('anna');

        return new DraftWrites($editing, $parser, $admin);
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
