<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The vocabulary of display rules, through its address: the configuration of the expression builder, a field for
 * every fact the shop's engine can ask about a visit, under the engine's group type
 *
 * Seeing the module is enough to read it; the parent class adds the access tests, so an admin without that
 * permission is refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorRuleVocabularyTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const VOCABULARY = 'backend/hryvinskyi_mega_menu/editor/ruleVocabulary';
    private const DEFAULT_STORE_VIEW = 1;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::VOCABULARY;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    public function testTheVocabularyIsAFieldForEachFactOfTheEngineWithTheShopsValues(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        $answer = $this->read(self::VOCABULARY . '/id/' . $menu->getId());
        $fields = $this->at($answer, 'config', 'fields');
        self::assertIsArray($fields, (string) json_encode($answer));
        $byType = array_column($fields, null, 'type');

        self::assertSame(
            [
                'mega_menu/combine',
                ['customer_group', 'date', 'page_type', 'category_page', 'cms_page'],
                ['value' => '0', 'label' => 'Not logged in'],
                ['scalar', 'date'],
                ['==', '!='],
            ],
            [
                $this->at($answer, 'config', 'combineType'),
                array_keys($byType),
                $this->at($byType, 'customer_group', 'options', 0),
                [$this->at($byType, 'date', 'valueType'), $this->at($byType, 'date', 'scalarType')],
                $this->at($byType, 'category_page', 'keptOperators'),
            ]
        );
    }
}
