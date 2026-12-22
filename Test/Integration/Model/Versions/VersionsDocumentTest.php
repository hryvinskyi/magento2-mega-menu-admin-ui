<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Model\Versions;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftContentReader;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionsDocument;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\PublishingScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\ObjectManager;
use PHPUnit\Framework\TestCase;

#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsDocumentTest extends TestCase
{
    public function testTheEditorAndVersionsFollowTheScheduledPlacementAtItsStartBeforeCron(): void
    {
        $objects = Bootstrap::getObjectManager();
        self::assertInstanceOf(ObjectManager::class, $objects);
        $start = new \DateTimeImmutable('2030-06-01T10:00:00Z');
        $now = $start->modify('-1 second');
        $clock = $this->createStub(UtcClockInterface::class);
        $clock->method('now')->willReturnCallback(static function () use (&$now): \DateTimeImmutable {
            return $now;
        });
        $objects->addSharedInstance($clock, UtcClockInterface::class, true);
        $id = ShopMenus::create('Timed placement', MenuInterface::PLACE_HEADER, [1])->getId();
        ShopMenus::draft($id, ['Bags' => []]);
        ShopMenus::publish($id);
        $editor = $objects->get(EditorDocument::class);
        $page = $objects->get(VersionsDocument::class);
        $reader = $objects->get(DraftContentReader::class);
        $editing = $objects->get(VersionEditingInterface::class);
        $versions = $objects->get(MenuVersionsInterface::class);
        $schedule = $objects->get(PublishingScheduleInterface::class);
        self::assertInstanceOf(EditorDocument::class, $editor);
        self::assertInstanceOf(VersionsDocument::class, $page);
        self::assertInstanceOf(DraftContentReader::class, $reader);
        self::assertInstanceOf(VersionEditingInterface::class, $editing);
        self::assertInstanceOf(MenuVersionsInterface::class, $versions);
        self::assertInstanceOf(PublishingScheduleInterface::class, $schedule);

        $edited = $objects->get(EditedVersions::class);
        self::assertInstanceOf(EditedVersions::class, $edited);
        $draft = $edited->loaded($id, null);
        $manual = ['place' => MenuInterface::PLACE_MANUAL, 'storeIds' => [1]];
        $editing->saveDraft($id, $reader->read($draft['tree'], $draft['design'], $manual), ShopMenus::ACTOR);
        $scheduled = $schedule->publishAt($id, $start, ShopMenus::ACTOR);
        $campaign = $editing->saveCampaign($id, 'Autumn', [], null, null, ShopMenus::ACTOR);
        $read = static function () use ($editor, $page, $versions, $id, $campaign): array {
            $document = $editor->build($id, $campaign->getId());
            $timeline = $page->build($id);

            return [
                $document['live']['placement'] ?? null,
                $document['placement'],
                $timeline['placementChanged'],
                $versions->unpublishedChanges($id),
            ];
        };
        $before = $read();
        $now = $start;
        self::assertSame($scheduled->getId(), $page->build($id)['liveVersion']);
        $atStart = $read();
        $original = $reader->read($draft['tree'], $draft['design'], $draft['placement']);
        $editing->saveDraft($id, $original, ShopMenus::ACTOR);
        self::assertSame(MenuInterface::PLACE_HEADER, ShopMenus::get($id)->getPlace());
        self::assertSame(
            [
                [$draft['placement'], $draft['placement'], true, 1],
                [$manual, $manual, false, 0],
                [$manual, $manual, true, 1],
            ],
            [$before, $atStart, $read()]
        );
    }

    public function testASavedPlacementAloneIsReportedUntilTheDraftIsPublished(): void
    {
        $objects = Bootstrap::getObjectManager();
        $editor = $objects->get(EditedVersions::class);
        $reader = $objects->get(DraftContentReader::class);
        $editing = $objects->get(VersionEditingInterface::class);
        $document = $objects->get(VersionsDocument::class);
        self::assertInstanceOf(EditedVersions::class, $editor);
        self::assertInstanceOf(DraftContentReader::class, $reader);
        self::assertInstanceOf(VersionEditingInterface::class, $editing);
        self::assertInstanceOf(VersionsDocument::class, $document);

        $id = ShopMenus::create('Placement preview', MenuInterface::PLACE_HEADER, [1])->getId();
        ShopMenus::draft($id, ['Bags' => []]);
        ShopMenus::publish($id);
        $draft = $editor->loaded($id, null);
        $content = $reader->read($draft['tree'], $draft['design'], [
            'place' => MenuInterface::PLACE_MANUAL,
            'storeIds' => [1],
        ]);
        $editing->saveDraft($id, $content, ShopMenus::ACTOR, $draft['revision']);

        $saved = $document->build($id);
        self::assertSame([true, [], []], [$saved['placementChanged'], $saved['changes'], $saved['designChanges']]);

        ShopMenus::publish($id);
        self::assertFalse($document->build($id)['placementChanged']);
    }
}
