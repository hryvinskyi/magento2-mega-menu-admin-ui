<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * Who sees a part with a rule, through its address: the shop's engine tries the rule for every customer group of the
 * shop on the page the body names, from the store view's today on; a rule that is not one about a visit is answered
 * with the place of the fault
 *
 * Seeing the module is enough to ask; the parent class adds the access tests, so an admin without that permission is
 * refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorWhoSeesTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const WHO_SEES = 'backend/hryvinskyi_mega_menu/editor/whoSees';
    private const DEFAULT_STORE_VIEW = 1;
    private const GUESTS = 0;
    private const GENERAL = 1;
    private const REFUSED = 422;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::WHO_SEES;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    public function testEachCustomerGroupIsAnsweredWhetherTheEngineShowsItThePartFromTodayOn(): void
    {
        $answer = $this->ask($this->rule('customer_group', '==', (string) self::GENERAL));
        $rows = $this->at($answer, 'rows');
        self::assertIsArray($rows, (string) json_encode($answer));
        $shown = array_column($rows, 'shown', 'groupId');

        self::assertSame(
            [[['from' => $this->today(), 'to' => null]], [false], [true]],
            [$this->at($answer, 'stretches'), $shown[self::GUESTS] ?? null, $shown[self::GENERAL] ?? null]
        );
    }

    public function testARuleThatIsNotOneAboutAVisitIsAnsweredWithThePlaceOfTheFault(): void
    {
        $answer = $this->ask($this->rule('weather', '==', 'rain'), self::REFUSED);

        self::assertSame(['refused' => 'invalid_rule', 'path' => 'conditions[0].type'], $answer);
    }

    /**
     * Ask who sees a part with the rule on the home page of the default store view
     *
     * @param array<string, mixed> $rule
     * @param int $status
     * @return array<mixed>
     */
    private function ask(array $rule, int $status = 200): array
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        return $this->post(
            self::WHO_SEES . '/id/' . $menu->getId(),
            ['rule' => $rule, 'storeId' => self::DEFAULT_STORE_VIEW, 'page' => 'home'],
            $status
        );
    }

    /**
     * A rule of one condition, as the expression builder stores it
     *
     * @param string $fact
     * @param string $operator
     * @param string $value
     * @return array<string, mixed>
     */
    private function rule(string $fact, string $operator, string $value): array
    {
        return [
            'type' => 'mega_menu/combine',
            'aggregator' => 'all',
            'conditions' => [['type' => $fact, 'attribute' => null, 'operator' => $operator, 'value' => $value]],
        ];
    }

    /**
     * The default store view's today
     *
     * @return string
     */
    private function today(): string
    {
        $clocks = Bootstrap::getObjectManager()->get(StoreClocksInterface::class);
        self::assertInstanceOf(StoreClocksInterface::class, $clocks);

        return $clocks->forStore(self::DEFAULT_STORE_VIEW)->now()->format('Y-m-d');
    }
}
