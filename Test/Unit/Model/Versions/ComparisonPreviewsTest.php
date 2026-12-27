<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewAddresses;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ComparisonPreviews;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewVisitFactoryInterface;
use Hryvinskyi\StorefrontPreview\Model\Address\DraftAddress;
use PHPUnit\Framework\TestCase;

class ComparisonPreviewsTest extends TestCase
{
    public function testNoProviderMeansNoAddressesAndNoRetainedCopies(): void
    {
        $addresses = $this->createStub(PreviewAddresses::class);
        $addresses->method('ofVisit')->willReturn(null);
        $kept = $this->createMock(KeptDraftsInterface::class);
        $kept->expects(self::never())->method('keep');
        $previews = new ComparisonPreviews(
            $addresses,
            $this->createStub(PreviewVisitFactoryInterface::class),
            $kept,
            new DraftAddress(),
            'home'
        );
        self::assertSame(['regular' => null, 'selected' => null], $previews->of(
            7,
            1,
            '2026-11-18',
            $this->createStub(DraftContentInterface::class),
            $this->createStub(DraftContentInterface::class)
        ));
    }
}
