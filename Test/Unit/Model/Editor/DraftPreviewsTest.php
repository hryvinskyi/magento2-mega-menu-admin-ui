<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftContentReader;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftPreviews;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuDesignReaderInterface;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuPlacementFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use PHPUnit\Framework\TestCase;

/**
 * A draft on the editor's screen that the reader refuses is never kept for the preview: what a save would refuse is
 * refused before anything is held under a token
 */
class DraftPreviewsTest extends TestCase
{
    public function testADraftTheReaderRefusesIsNotKept(): void
    {
        $parser = $this->createStub(TreeParserInterface::class);
        $parser->method('parse')->willThrowException(
            new InvalidTreeException(__('The field "ident" is required.'), 'kids[0].ident')
        );
        $drafts = $this->createMock(KeptDraftsInterface::class);
        $drafts->expects(self::never())->method('keep');
        $previews = new DraftPreviews(
            new DraftContentReader(
                $this->createStub(DraftContentFactoryInterface::class),
                $parser,
                $this->createStub(MenuDesignReaderInterface::class),
                $this->createStub(MenuPlacementFactoryInterface::class)
            ),
            $drafts
        );

        $this->expectException(InvalidTreeException::class);

        $previews->keep(7, '{"v":1,"kids":[{"id":"b_1","k":"cms"}]}', [], ['place' => 'manual', 'storeIds' => []], null);
    }
}
