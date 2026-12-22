<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\MenuCampaigns;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\ChangeInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * Saving a campaign from the editor's address: the tree the person edited is kept as what it changes in the regular
 * menu, and a campaign with dates — before the save or after it — is saved only by a role that may publish, since
 * it changes what visitors see when it runs; one without dates is saved by any role that may change menus
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsSaveCampaignTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const SAVE = 'backend/hryvinskyi_mega_menu/versions/saveCampaign';
    private const LOAD = 'backend/hryvinskyi_mega_menu/editor/load/id/';
    private const DEFAULT_STORE_VIEW = 1;
    private const NOT_ALLOWED = 403;

    /**
     * @var string
     */
    protected $resource = AdminResources::MENUS;

    /**
     * @var string
     */
    protected $uri = self::SAVE;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    /**
     * The access tests of the parent class dispatch this address as a POST, which the admin refuses without the
     * session's form key; what they read is the permission, so they are given one
     *
     * @return void
     */
    protected function setUp(): void
    {
        parent::setUp();

        $this->httpRequest()->setQueryValue('form_key', $this->formKey());
    }

    public function testSavingAnOpenCampaignCannotRemoveAnItemPublishedSinceItOpened(): void
    {
        $id = $this->publishedMenu()->getId();
        $campaign = MenuCampaigns::save($id, 'Sale', null, null);
        $loaded = $this->read(self::LOAD . $id . '/version/' . $campaign->getId());
        ShopMenus::draft($id, ['Bags' => [], 'Wallets' => []]);
        ShopMenus::publish($id);

        $answer = $this->post(self::SAVE . '/id/' . $id, [
            'version' => $campaign->getId(),
            'revision' => $loaded['revision'],
            'name' => 'Offer',
            'tree' => $loaded['tree'],
            'baseKey' => $loaded['baseKey'] ?? null,
            'preserveSchedule' => true,
        ], 409);

        self::assertSame(['refused' => 'stale_draft'], $answer);
        $unchanged = MenuCampaigns::get($campaign->getId());
        self::assertSame($campaign->getRevision(), $unchanged->getRevision());
        self::assertSame([], $unchanged->getChanges());
    }

    public function testSavingCampaignContentKeepsExactUtcSecondsAndLeavesTheDraftAlone(): void
    {
        $id = $this->publishedMenu()->getId();
        $campaign = MenuCampaigns::save($id, 'Sale', '2099-03-01 09:14:03', '2099-03-02 23:59:59');
        $path = self::LOAD . $id . '/version/' . $campaign->getId();
        $loaded = $this->read($path);
        $tree = $this->tree(['Bags', 'Sale']);
        $body = [
            'version' => $campaign->getId(),
            'revision' => $loaded['revision'],
            'name' => 'Offer',
            'tree' => $tree,
            'baseKey' => $loaded['baseKey'] ?? null,
            'preserveSchedule' => true,
            'note' => 'Sale first',
        ];
        $saved = $this->post(self::SAVE . '/id/' . $id, $body);
        $stored = MenuCampaigns::get($campaign->getId());
        self::assertSame('Sale first', $stored->getNote());
        self::assertSame('2099-03-01 09:14:03', $stored->getStartsAt());
        self::assertSame('2099-03-02 23:59:59', $stored->getEndsAt());
        $again = $this->read($path);
        self::assertSame($this->at($saved, 'version', 'revision'), $again['revision']);
        self::assertIsString($again['tree']);
        self::assertJsonStringEqualsJsonString($tree, $again['tree']);
        self::assertSame(['Bags'], ShopMenus::draftBar($id));
        self::assertSame(['refused' => 'stale_draft'], $this->post(self::SAVE . '/id/' . $id, $body, 409));
    }

    public function testAnOverlongCampaignNamePointsToTheFieldAndKeepsTheLastValidName(): void
    {
        $id = $this->publishedMenu()->getId();
        $route = self::SAVE . '/id/' . $id;
        $base = $this->draftBase($id);
        $limit = str_repeat('é', 255);
        $saved = $this->post($route, $base + $this->campaign(null, null, ' ' . $limit . ' ', null, null));
        self::assertSame($limit, $this->at($saved, 'version', 'name'));
        $refused = $this->post($route, $base + $this->campaign(null, null, $limit . 'é', null, null), 422);
        self::assertSame(['refused' => 'name_too_long', 'path' => 'name'], $refused);
        self::assertCount(1, MenuCampaigns::of($id));
    }

    public function testACampaignSavedAsATreeKeepsOnlyThePartItAddsToTheRegularMenu(): void
    {
        $menu = $this->publishedMenu();

        ShopMenus::draft($menu->getId(), ['Bags' => [], 'Sale' => []]);
        $answer = $this->post(self::SAVE . '/id/' . $menu->getId(), $this->draftBase($menu->getId()) + [
            'version' => null,
            'revision' => null,
            'name' => 'Black Friday',
            'tree' => $this->tree(['Bags', 'Sale']),
            'startsAt' => null,
            'endsAt' => null,
        ]);

        $campaignId = $this->at($answer, 'version', 'id');
        self::assertIsInt($campaignId);
        self::assertSame(
            ['campaign', 'Black Friday', null],
            [
                $this->at($answer, 'version', 'kind'),
                $this->at($answer, 'version', 'name'),
                $this->at($answer, 'version', 'startsAt'),
            ]
        );
        self::assertSame(
            [['add', 'i_sale']],
            array_map(
                static fn (ChangeInterface $change): array => [$change->getOperation(), $change->getPartId()],
                MenuCampaigns::get($campaignId)->getChanges()
            ),
            'the campaign keeps what differs from the regular menu, not a copy of it'
        );
    }

    public function testWithoutTheRightToPublishOnlyACampaignWithoutDatesBeforeAndAfterIsSaved(): void
    {
        $menu = $this->publishedMenu();
        $address = self::SAVE . '/id/' . $menu->getId();
        $dated = MenuCampaigns::save(
            $menu->getId(),
            'Christmas gifting',
            MenuCampaigns::STARTS_LATER,
            MenuCampaigns::ENDS_LATER
        );
        $base = $this->draftBase($menu->getId());
        $this->deny(AdminResources::PUBLISH);

        $undated = $this->post($address, $base + $this->campaign(null, null, 'Ideas', null, null));
        $datedAfter = $this->post(
            $address,
            $base + $this->campaign(null, null, 'Cyber Monday', '2099-03-02T00:00', '2099-03-04T00:00'),
            self::NOT_ALLOWED
        );
        $datedBefore = $this->post(
            $address,
            $base + $this->campaign($dated->getId(), $dated->getRevision(), 'Christmas gifting', null, null),
            self::NOT_ALLOWED
        );

        self::assertSame('Ideas', $this->at($undated, 'version', 'name'));
        self::assertSame(['refused' => 'publish_not_allowed'], $datedAfter, 'a new campaign given dates');
        self::assertSame(['refused' => 'publish_not_allowed'], $datedBefore, 'a campaign with dates, saved without');
        self::assertSame(
            ['Ideas', 'Christmas gifting'],
            array_map(
                static fn ($campaign): string => $campaign->getName(),
                MenuCampaigns::of($menu->getId())
            ),
            'only the undated campaign was stored'
        );
        self::assertSame(MenuCampaigns::STARTS_LATER, MenuCampaigns::get($dated->getId())->getStartsAt());
    }

    /**
     * @return array{baseKey: string}
     */
    private function draftBase(int $menuId): array
    {
        $key = $this->at($this->read(self::LOAD . $menuId), 'baseKey');
        self::assertIsString($key);

        return ['baseKey' => $key];
    }

    /**
     * A menu whose bar is one item, published
     *
     * @return MenuInterface
     */
    private function publishedMenu(): MenuInterface
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        ShopMenus::publish($menu->getId());

        return $menu;
    }

    /**
     * The body of a save of a campaign whose tree is the published bar
     *
     * @param int|null $versionId
     * @param int|null $revision
     * @param string $name
     * @param string|null $startsAt
     * @param string|null $endsAt
     * @return array<string, mixed>
     */
    private function campaign(?int $versionId, ?int $revision, string $name, ?string $startsAt, ?string $endsAt): array
    {
        return [
            'version' => $versionId,
            'revision' => $revision,
            'name' => $name,
            'tree' => $this->tree(['Bags']),
            'startsAt' => $startsAt,
            'endsAt' => $endsAt,
        ];
    }

    /**
     * A printed tree whose bar holds an item for each title, each linking to an address made from it
     *
     * @param list<string> $titles
     * @return string
     */
    private function tree(array $titles): string
    {
        return (string) json_encode([
            'v' => 1,
            'kids' => array_map(
                static fn (string $title): array => [
                    'id' => 'i_' . strtolower($title),
                    'k' => 'item',
                    't' => ['*' => $title],
                    'link' => ['k' => 'url', 'u' => '/' . strtolower($title)],
                ],
                $titles
            ),
        ], JSON_THROW_ON_ERROR);
    }
}
