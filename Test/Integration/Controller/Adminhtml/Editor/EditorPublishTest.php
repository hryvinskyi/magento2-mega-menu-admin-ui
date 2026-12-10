<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * Making a menu live from the editor's address: the draft the shop has stored becomes what the storefront is given,
 * and only a request that carries the session's form key does it
 *
 * The session's form key is the only thing standing between a page on another site and a menu of this shop going
 * live, so a request that cannot name it changes nothing at all — it is sent once a draft differs from what is live,
 * which is when ignoring it would be seen. A second publish of a draft that is already live comes back as the
 * engine's own refusal rather than as a failure, which is the whole chain from the engine to the wire.
 *
 * What publishing itself does to the stored versions and the headers of store views is the engine's own, proven
 * over the real tables where it lives; here it is the way in that is read.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorPublishTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const PUBLISH = 'backend/hryvinskyi_mega_menu/editor/publish';
    private const DEFAULT_STORE_VIEW = 1;
    private const ALREADY_LIVE = 422;

    /**
     * @var string
     */
    protected $resource = AdminResources::PUBLISH;

    /**
     * @var string
     */
    protected $uri = self::PUBLISH;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    /**
     * The access tests of the parent class dispatch this address as a POST, and the admin refuses a POST before it
     * reaches a controller unless it carries the session's form key; what they read is the permission, so they are
     * given one
     *
     * @return void
     */
    protected function setUp(): void
    {
        parent::setUp();

        $this->httpRequest()->setQueryValue('form_key', $this->formKey());
    }

    public function testOnlyARequestCarryingTheSessionsFormKeyMakesTheStoredDraftLive(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $address = self::PUBLISH . '/id/' . $menu->getId();

        $answer = $this->post($address, []);

        self::assertSame(
            [['version' => 1], ['Bags']],
            [$answer, $this->printedBar($menu->getId())],
            'the publish answers the number the new live version got, and the stored draft is what is given out'
        );

        ShopMenus::draft($menu->getId(), ['Luggage' => []]);
        $this->postWithTheWrongFormKey($address);

        self::assertSame(
            ['Bags'],
            $this->printedBar($menu->getId()),
            'a request that cannot name the key of this session leaves the storefront with what was published'
        );
    }

    public function testPublishingADraftThatIsAlreadyLiveComesBackAsTheEnginesOwnRefusal(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $address = self::PUBLISH . '/id/' . $menu->getId();
        $this->post($address, []);

        $answer = $this->post($address, [], self::ALREADY_LIVE);

        self::assertSame(['refused' => 'nothing_to_publish'], $answer);
        self::assertSame(['Bags'], $this->printedBar($menu->getId()));
    }

    /**
     * POST an admin path as the island does, but carrying a form key that is not the session's
     *
     * A page on another site can make a browser send this request, but it cannot know the key the session holds,
     * which is the whole of what stands between such a page and a menu of this shop going live.
     *
     * @param string $path
     * @return void
     */
    private function postWithTheWrongFormKey(string $path): void
    {
        $this->newExchange();
        $request = $this->httpRequest();
        $request->setMethod(HttpRequest::METHOD_POST);
        $request->setQueryValue('isAjax', 'true');
        $request->setQueryValue('form_key', 'not-the-key-of-this-session');
        $request->setContent('{}');
        $this->follow($path);
    }

    /**
     * The titles the storefront is given for the default store view, in their order
     *
     * @param int $menuId
     * @return list<string>
     */
    private function printedBar(int $menuId): array
    {
        $lookup = Bootstrap::getObjectManager()->get(WrittenMenuLookupInterface::class);
        self::assertInstanceOf(WrittenMenuLookupInterface::class, $lookup);
        $written = $lookup->writtenMenuOf($menuId, self::DEFAULT_STORE_VIEW);
        self::assertNotNull($written, 'the published menu was written for the store view it serves');

        return array_map(
            static fn (WrittenEntryInterface $entry): string => $entry->getTitle(),
            $written->getEntries()
        );
    }
}
