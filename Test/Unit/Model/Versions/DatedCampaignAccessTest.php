<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Versions\DatedCampaignAccess;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal\PublishNotAllowedException;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Magento\Framework\AuthorizationInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * A campaign with dates changes what visitors see when it runs, the way a publish does, so changing one — giving it
 * dates, or saving or deleting one that has them — takes the right to publish; a campaign without dates before and
 * after the change reaches no visitor, and changing menus is enough for it
 */
class DatedCampaignAccessTest extends TestCase
{
    private const PUBLISH = 'Hryvinskyi_MegaMenu::publish';

    /**
     * @return array<string, array{string|null, bool, bool, bool}>
     */
    public static function changes(): array
    {
        return [
            'no dates before or after, without the right to publish' => [null, false, false, true],
            'dates before the change, without the right to publish' => ['2026-11-27 00:00:00', false, false, false],
            'dates after the change, without the right to publish' => [null, true, false, false],
            'dates before and after, with the right to publish' => ['2026-11-27 00:00:00', true, true, true],
        ];
    }

    #[DataProvider('changes')]
    public function testChangingACampaignWithDatesTakesTheRightToPublish(
        ?string $startsBefore,
        bool $datedAfter,
        bool $mayPublish,
        bool $allowed
    ): void {
        $authorization = $this->createStub(AuthorizationInterface::class);
        $authorization->method('isAllowed')->willReturnCallback(
            static fn (string $resource): bool => $resource === self::PUBLISH && $mayPublish
        );
        $before = $this->createStub(VersionInterface::class);
        $before->method('getStartsAt')->willReturn($startsBefore);
        $before->method('getEndsAt')->willReturn($startsBefore === null ? null : '2026-12-01 00:00:00');

        try {
            (new DatedCampaignAccess($authorization))->check($before, $datedAfter);
            $refused = false;
        } catch (PublishNotAllowedException) {
            $refused = true;
        }

        self::assertSame(!$allowed, $refused);
    }

    public function testANewCampaignWithoutDatesTakesOnlyTheRightToChangeMenus(): void
    {
        $authorization = $this->createStub(AuthorizationInterface::class);
        $authorization->method('isAllowed')->willReturn(false);

        (new DatedCampaignAccess($authorization))->check(null, false);

        $this->expectException(PublishNotAllowedException::class);
        (new DatedCampaignAccess($authorization))->check(null, true);
    }
}
