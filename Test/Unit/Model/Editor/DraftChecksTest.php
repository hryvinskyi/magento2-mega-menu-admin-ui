<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftChecks;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\KeptDraft;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\CheckedStoreViews;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\PlainDates;
use Hryvinskyi\MegaMenuApi\Api\Check\CheckSubjectFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuChecksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\CheckSubjectInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\TestCase;

/**
 * The checks of a draft a screen kept are run over that draft, read once, for its store views and with its token,
 * and each finding is answered as the screen reads it: its code, its tone, its part, its store view and its facts,
 * the facts an object even when there are none and an instant among them worded for the admin, in the order the
 * checks found them
 */
class DraftChecksTest extends TestCase
{
    private const MENU = 7;
    private const TOKEN = 'kept-on-screen';

    public function testEveryFindingOfTheKeptDraftIsAnsweredWithWhatTheScreenWordsItFrom(): void
    {
        $draft = $this->createStub(DraftContentInterface::class);
        $placement = $this->createStub(MenuPlacementInterface::class);
        $placement->method('getStoreIds')->willReturn([1]);
        $draft->method('getPlacement')->willReturn($placement);
        $asked = [];
        $subject = $this->createStub(CheckSubjectInterface::class);
        $subjects = $this->createStub(CheckSubjectFactoryInterface::class);
        $subjects->method('create')->willReturnCallback(
            static function (
                int $menuId,
                DraftContentInterface $content,
                array $storeIds,
                string $draftToken
            ) use (
                &$asked,
                $subject
            ): CheckSubjectInterface {
                $asked[] = [$menuId, $content, $storeIds, $draftToken];

                return $subject;
            }
        );
        $checks = $this->createStub(MenuChecksInterface::class);
        $checks->method('run')->willReturn([
            $this->finding('switched_off', FindingTone::Warn, 'i_sale', 1, ['kind' => 'cms', 'shown' => false]),
            $this->finding('outside_address', FindingTone::Error, 'i_journal', null, [
                'status' => 404,
                'checkedAt' => '2026-11-17 02:10:00',
            ]),
            $this->finding('picture_weight', FindingTone::Ok, null, null, []),
        ]);

        $answer = (new DraftChecks($this->keptDraft($draft), $subjects, $checks, new Moments(new PlainDates())))
            ->of(self::MENU, self::TOKEN);

        self::assertSame(
            [
                'the subject' => [[self::MENU, $draft, [1], self::TOKEN]],
                'the answer' => '{"findings":['
                    . '{"code":"switched_off","tone":"warn","partId":"i_sale","storeId":1,'
                    . '"facts":{"kind":"cms","shown":false}},'
                    . '{"code":"outside_address","tone":"error","partId":"i_journal","storeId":null,'
                    . '"facts":{"status":404,"checkedAt":{"at":"2026-11-17 02:10:00",'
                    . '"date":"date|2026-11-17 02:10:00","day":"day|2026-11-17 02:10:00",'
                    . '"time":"time|2026-11-17 02:10:00"}}},'
                    . '{"code":"picture_weight","tone":"ok","partId":null,"storeId":null,"facts":{}}]}',
            ],
            ['the subject' => $asked, 'the answer' => json_encode($answer, JSON_THROW_ON_ERROR)]
        );
    }

    /**
     * The kept draft of a shop with store views 1 and 2, where the screen kept this draft
     *
     * @param DraftContentInterface $kept
     * @return KeptDraft
     */
    private function keptDraft(DraftContentInterface $kept): KeptDraft
    {
        $drafts = $this->createStub(KeptDraftsInterface::class);
        $drafts->method('contentOf')->willReturnCallback(
            static fn (string $token, int $menuId): ?DraftContentInterface
                => $token === self::TOKEN && $menuId === self::MENU ? $kept : null
        );
        $stores = $this->createStub(StoreManagerInterface::class);
        $stores->method('getStores')->willReturn([
            1 => $this->createStub(StoreInterface::class),
            2 => $this->createStub(StoreInterface::class),
        ]);

        return new KeptDraft(
            $drafts,
            $this->createStub(MenuRepositoryInterface::class),
            new CheckedStoreViews($stores)
        );
    }

    /**
     * @param string $code
     * @param FindingTone $tone
     * @param string|null $partId
     * @param int|null $storeId
     * @param array<string, string|int|bool|null> $facts
     * @return FindingInterface
     */
    private function finding(
        string $code,
        FindingTone $tone,
        ?string $partId,
        ?int $storeId,
        array $facts
    ): FindingInterface {
        $finding = $this->createStub(FindingInterface::class);
        $finding->method('getCode')->willReturn($code);
        $finding->method('getTone')->willReturn($tone);
        $finding->method('getPartId')->willReturn($partId);
        $finding->method('getStoreId')->willReturn($storeId);
        $finding->method('getFacts')->willReturn($facts);

        return $finding;
    }
}
