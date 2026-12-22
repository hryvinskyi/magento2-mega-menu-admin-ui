<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\Clock\Test\Integration\Fixture\FixedUtcTime;
use Hryvinskyi\MegaMenu\Model\Tick\Tick;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\ModelsLine;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\SampleThemeFamily;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Magento\Framework\App\ResourceConnection;
use Magento\Framework\App\Response\Http as HttpResponse;
use Magento\Store\Model\ScopeInterface;
use Magento\Store\Model\StoreManagerInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\Cache;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\ObjectManager;
use Magento\TestFramework\TestCase\AbstractBackendController;
use PHPUnit\Framework\Attributes\DataProvider;

/**
 * The mega menu's section as Stores › Configuration draws it for an administrator: the fieldsets, the fields in them
 * with the label each carries, and, in a narrower scope, only the fields that exist at that scope; the read-only
 * rows built from what the module found in the shop; and, when the module is switched off in the scope shown, a
 * reminder at the top of the page
 *
 * The parent class adds the access tests: a role without the section's permission is not shown the section.
 */
#[AppArea('adminhtml'), DbIsolation(true)]
class SettingsPageTest extends AbstractBackendController
{
    private const SECTION = 'hryvinskyi_mega_menu';
    private const ENABLED = 'hryvinskyi_mega_menu/general/enabled';
    private const REFUSALS = '//*[contains(@data-mage-init, "refusals")]';
    private const SWITCHED_OFF = 'Mega Menu is switched off.';
    private const EVERY_STORE_VIEW = 'Mega Menu is switched off. Every store view shows its theme’s own menu; the '
        . 'menus, their versions and their schedules are kept.';
    private const EVERY_STORE_VIEW_OF_THE_WEBSITE = 'Mega Menu is switched off. Every store view of this website '
        . 'shows its theme’s own menu; the menus, their versions and their schedules are kept.';

    /**
     * The fieldsets of the section, each with the fields it holds and their labels
     */
    private const FIELDS = [
        'general' => [
            'title' => 'General',
            'fields' => ['enabled' => 'Enabled', 'adapter' => 'Open and Close With'],
        ],
        'catalog' => [
            'title' => 'Categories and Links',
            'fields' => [
                'include_in_menu' => 'Respect “Include in Menu”',
                'unavailable' => 'A Link to Something That Is Switched Off',
                'empty' => 'A Link to a Category Without Products',
                'check_external' => 'Check Addresses Outside the Shop',
                'check_external_time' => 'Start At',
            ],
        ],
        'loading' => [
            'title' => 'Loading',
            'fields' => [
                'images' => 'Pictures in a Panel',
                'submenus' => 'Submenus',
                'hover_delay' => 'Hover Opens After',
            ],
        ],
        'clicks' => [
            'title' => 'Clicks',
            'fields' => [
                'enabled' => 'Count Clicks',
                'consent' => 'Count Only With Consent for Statistics',
                'data_layer' => 'Also Send to the Data Layer',
                'keep_months' => 'Keep Daily Totals For',
            ],
        ],
        'versions' => [
            'title' => 'Versions',
            'fields' => ['keep' => 'Keep Published Versions'],
        ],
        'suggestions' => [
            'title' => 'Suggestions',
            'fields' => [
                'look' => 'Look for Suggestions',
                'ai' => 'Use AI Models',
                'ai_translate' => 'Translate Titles',
                'ai_wording' => 'Propose Wording and Regrouping',
            ],
        ],
        'developer' => [
            'title' => 'Developer',
            'fields' => [
                'outline' => 'Outline the Parts of the Menu on the Storefront',
                'log' => 'Log Publishing and Switching',
            ],
        ],
    ];

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::config';

    /**
     * @var string
     */
    protected $uri = 'backend/admin/system_config/edit/section/hryvinskyi_mega_menu';

    /**
     * Stores › Configuration sends an administrator without the section's permission on to a section they may see
     *
     * @var int
     */
    protected $expectedNoAccessResponseCode = 302;

    /**
     * The clock a test fixed, put back after it
     *
     * @var FixedUtcTime|null
     */
    private ?FixedUtcTime $clock = null;

    protected function tearDown(): void
    {
        $this->clock?->restore();
        $this->clock = null;
        parent::tearDown();
    }

    public function testTheDefaultScopeDrawsEveryFieldsetWithItsFieldsAndTheirLabels(): void
    {
        $xpath = $this->page($this->uri);

        foreach (self::FIELDS as $group => $fieldset) {
            self::assertSame(
                $fieldset['title'],
                $this->text($xpath, '//*[@id="' . self::SECTION . '_' . $group . '-head"]'),
                'The fieldset ' . $group
            );
            foreach ($fieldset['fields'] as $field => $label) {
                self::assertSame($label, $this->labelOf($xpath, $group, $field), $group . '/' . $field);
                self::assertNotSame(
                    '',
                    $this->noteOf($xpath, $group, $field),
                    $group . '/' . $field . ' has no comment'
                );
            }
        }
    }

    /**
     * @return array<string, array{string, list<string>}>
     */
    public static function narrowerScopes(): array
    {
        return [
            'a website' => [
                'website',
                [
                    'general/enabled',
                    'general/adapter',
                    'loading/images',
                    'loading/submenus',
                    'loading/hover_delay',
                    'clicks/enabled',
                    'clicks/consent',
                    'clicks/data_layer',
                    'developer/outline',
                ],
            ],
            'a store view' => [
                'store',
                ['general/adapter', 'loading/images', 'loading/submenus', 'loading/hover_delay', 'developer/outline'],
            ],
        ];
    }

    /**
     * @param list<string> $expected
     */
    #[DataProvider('narrowerScopes')]
    public function testANarrowerScopeShowsOnlyTheFieldsThatExistThere(string $scope, array $expected): void
    {
        $xpath = $this->page($this->uri . '/' . $scope . '/' . $this->scopeId($scope));

        $shown = [];
        foreach (self::FIELDS as $group => $fieldset) {
            foreach (array_keys($fieldset['fields']) as $field) {
                if ($this->labelOf($xpath, $group, $field) !== '') {
                    $shown[] = $group . '/' . $field;
                }
            }
        }

        self::assertSame($expected, $shown);
    }

    public function testProviderSetupHasADependencyTargetButNoEditableValue(): void
    {
        $page = $this->page($this->uri);
        $row = $this->row('suggestions', 'status');
        $status = $this->element($page, $row . '//*[@id="' . self::SECTION . '_suggestions_status"]');
        self::assertNotSame('', trim($status->textContent));
        self::assertSame(0.0, $page->evaluate('count(' . $row . '//*[self::input or self::select or self::textarea])'));
    }

    /**
     * A shop without a model: the dot of the models' row says that it is not set up, beside a row about something every
     * shop has
     */
    public function testTheDotOfTheModelsRowIsNotGreenUntilAModelIsSetUp(): void
    {
        $suggestions = $this->createStub(SuggestionsInterface::class);
        $suggestions->method('status')
            ->willReturn(['available' => false, 'model' => '', 'budget' => '', 'spent' => '']);
        $objects = Bootstrap::getObjectManager();
        self::assertInstanceOf(ObjectManager::class, $objects);
        $objects->addSharedInstance($suggestions, SuggestionsInterface::class, true);
        $objects->removeSharedInstance(ModelsLine::class);
        try {
            $page = $this->page($this->uri);
        } finally {
            $objects->removeSharedInstance(SuggestionsInterface::class, true);
            $objects->removeSharedInstance(ModelsLine::class);
        }

        $dot = '//*[contains(@class, "mega-menu-status__dot")]';
        self::assertSame(
            [
                'suggestions/status' => 'mega-menu-status__dot mega-menu-status__dot--not-set-up',
                'loading/page_cache' => 'mega-menu-status__dot',
            ],
            [
                'suggestions/status' => $this->element($page, $this->row('suggestions', 'status') . $dot)
                    ->getAttribute('class'),
                'loading/page_cache' => $this->element($page, $this->row('loading', 'page_cache') . $dot)
                    ->getAttribute('class'),
            ]
        );
    }

    /**
     * Each typed field carries the class its rule is found by, and the page holds the hidden banner with the sentences
     * the browser says without asking the server
     */
    public function testThePageHoldsWhatItRefusesATypedValueWith(): void
    {
        $xpath = $this->page($this->uri);

        $classes = [];
        foreach (['time' => 'catalog_check_external_time', 'delay' => 'loading_hover_delay'] as $rule => $field) {
            $input = $this->element($xpath, '//input[@id="' . self::SECTION . '_' . $field . '"]');
            $classes[$rule] = in_array('mega-menu-' . $rule, explode(' ', $input->getAttribute('class')), true);
        }
        self::assertSame(['time' => true, 'delay' => true], $classes);

        $banner = $this->element($xpath, self::REFUSALS);
        self::assertTrue($banner->hasAttribute('hidden'));
        $mount = json_decode($banner->getAttribute('data-mage-init'), true, 8, JSON_THROW_ON_ERROR);
        self::assertIsArray($mount);
        $script = $mount['Hryvinskyi_MegaMenuAdminUi/js/settings/refusals'] ?? null;
        self::assertIsArray($script);
        self::assertSame(
            [
                [
                    'time' => 'Enter a time such as 03:10 or 23:30.',
                    'delay' => 'Enter a whole number of milliseconds from 0 to 1000.',
                ],
                [
                    'The configuration was not saved. One field needs a correction; it is marked below.',
                    'The configuration was not saved. 2 fields need a correction; they are marked below.',
                ],
            ],
            [$script['messages'] ?? null, $script['sentences'] ?? null]
        );
    }

    /**
     * A shop whose store views belong to a family a module registered, served through Varnish, whose cron finished
     * its check five minutes ago and whose main menu has a campaign to come
     */
    #[
        AppIsolation(true),
        Config('general/locale/timezone', 'Europe/Berlin'),
        Config('system/full_page_cache/caching_application', '2'),
        Cache('full_page', true)
    ]
    public function testTheReadOnlyRowsSayWhatTheModuleFoundInThisShop(): void
    {
        $this->clock = FixedUtcTime::setTo('2031-03-10 09:42:00');
        SampleThemeFamily::register();
        $this->cronFinishedAt('2031-03-10 09:37:00');
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [$this->scopeId('store')]);
        ShopMenus::draft($main->getId(), ['Bags' => [], 'Sale' => []]);
        ShopMenus::publish($main->getId());
        ShopMenus::campaign($main->getId(), 'Spring sale', 'Sale', '2031-03-13 23:00:00', '2031-03-20 23:00:00');
        $storeViews = $this->storeViewNames();

        $page = $this->page($this->uri);

        self::assertSame(
            [
                'general/theme' => [
                    'Theme',
                    $storeViews . ': a Sample theme, opened with a sample script.',
                ],
                'general/breakpoints' => [
                    'Breakpoints',
                    $storeViews . ': small 480 · large 1024; a bar from large.',
                ],
                'loading/page_cache' => [
                    'Page Cache',
                    'Varnish. A menu is cached as a fragment of its own, so a publish rebuilds that fragment and '
                        . 'leaves the pages alone. A menu with a rule that looks at the page is written into each '
                        . 'page instead.',
                ],
                'versions/schedule' => [
                    'Schedule',
                    'Cron ran 5 minutes ago. Next switch: Spring sale takes over in Main menu on Fri 14 Mar at 00:00.',
                ],
            ],
            [
                'general/theme' => $this->statusRow($page, 'general', 'theme'),
                'general/breakpoints' => $this->statusRow($page, 'general', 'breakpoints'),
                'loading/page_cache' => $this->statusRow($page, 'loading', 'page_cache'),
                'versions/schedule' => $this->statusRow($page, 'versions', 'schedule'),
            ]
        );
    }

    #[Config(self::ENABLED, '0'), Config(self::ENABLED, '0', ScopeInterface::SCOPE_STORE, 'default')]
    public function testWithTheModuleSwitchedOffThePageSaysSo(): void
    {
        $page = $this->page($this->uri);

        self::assertStringContainsString(
            self::EVERY_STORE_VIEW,
            $this->text($page, '//div[@role="status" and contains(@class, "message-warning")]')
        );
    }

    #[Config(self::ENABLED, '1')]
    public function testWithTheModuleSwitchedOnThePageHasNoReminder(): void
    {
        $page = $this->page($this->uri);

        self::assertSame('General', $this->text($page, '//*[@id="' . self::SECTION . '_general-head"]'));
        self::assertStringNotContainsString(self::SWITCHED_OFF, $this->text($page, '//body'));
    }

    #[Config(self::ENABLED, '1'), Config(self::ENABLED, '0', ScopeInterface::SCOPE_WEBSITE, 'base')]
    public function testAtAWebsiteWhereTheModuleIsSwitchedOffThePageSaysSoForThatWebsite(): void
    {
        $page = $this->page($this->uri . '/website/' . $this->scopeId('website'));

        self::assertStringContainsString(self::EVERY_STORE_VIEW_OF_THE_WEBSITE, $this->text($page, '//body'));
    }

    #[Config(self::ENABLED, '0')]
    public function testAnotherSectionsPageHoldsNeitherTheReminderNorTheBanner(): void
    {
        $page = $this->page('backend/admin/system_config/edit/section/general');

        self::assertSame('Country Options', $this->text($page, '//*[@id="general_country-head"]'));
        self::assertStringNotContainsString(self::SWITCHED_OFF, $this->text($page, '//body'));
        self::assertSame(0.0, $page->evaluate('count(' . self::REFUSALS . ')'));
    }

    /**
     * Dispatch a section address as an administrator and read the page
     *
     * @param string $address
     * @return \DOMXPath
     */
    private function page(string $address): \DOMXPath
    {
        $this->dispatch($address);
        $response = $this->getResponse();
        self::assertInstanceOf(HttpResponse::class, $response);
        self::assertSame(200, $response->getHttpResponseCode());

        $document = new \DOMDocument();
        $errors = libxml_use_internal_errors(true);
        $document->loadHTML((string) $response->getBody());
        libxml_clear_errors();
        libxml_use_internal_errors($errors);

        return new \DOMXPath($document);
    }

    /**
     * The label of a field, or an empty text when the page draws no such field
     *
     * @param \DOMXPath $xpath
     * @param string $group
     * @param string $field
     * @return string
     */
    private function labelOf(\DOMXPath $xpath, string $group, string $field): string
    {
        return $this->text($xpath, $this->row($group, $field) . '/td[@class="label"]//span');
    }

    /**
     * The comment printed under a field, or an empty text when there is none
     *
     * @param \DOMXPath $xpath
     * @param string $group
     * @param string $field
     * @return string
     */
    private function noteOf(\DOMXPath $xpath, string $group, string $field): string
    {
        return $this->text($xpath, $this->row($group, $field) . '//p[contains(@class, "note")]');
    }

    /**
     * @param string $group
     * @param string $field
     * @return string
     */
    private function row(string $group, string $field): string
    {
        return '//tr[@id="row_' . self::SECTION . '_' . $group . '_' . $field . '"]';
    }

    /**
     * @param \DOMXPath $xpath
     * @param string $query
     * @return string
     */
    private function text(\DOMXPath $xpath, string $query): string
    {
        $nodes = $xpath->query($query);
        self::assertInstanceOf(\DOMNodeList::class, $nodes);

        $node = $nodes->item(0);

        return $node instanceof \DOMNode ? trim($node->textContent) : '';
    }

    /**
     * @param \DOMXPath $xpath
     * @param string $query
     * @return \DOMElement
     */
    private function element(\DOMXPath $xpath, string $query): \DOMElement
    {
        $nodes = $xpath->query($query);
        self::assertInstanceOf(\DOMNodeList::class, $nodes);
        $node = $nodes->item(0);
        self::assertInstanceOf(\DOMElement::class, $node, $query);

        return $node;
    }

    /**
     * The ID of the default website or of its default store view
     *
     * @param string $scope website or store
     * @return int
     */
    private function scopeId(string $scope): int
    {
        $stores = Bootstrap::getObjectManager()->get(StoreManagerInterface::class);
        self::assertInstanceOf(StoreManagerInterface::class, $stores);

        return (int) ($scope === 'website'
            ? $stores->getDefaultStoreView()?->getWebsiteId()
            : $stores->getDefaultStoreView()?->getId());
    }

    /**
     * The label of a read-only row and the sentences it shows
     *
     * @param \DOMXPath $xpath
     * @param string $group
     * @param string $field
     * @return array{string, string}
     */
    private function statusRow(\DOMXPath $xpath, string $group, string $field): array
    {
        return [
            $this->labelOf($xpath, $group, $field),
            $this->text($xpath, $this->row($group, $field) . '//*[contains(@class, "mega-menu-status__text")]'),
        ];
    }

    /**
     * Record a finished run of the engine's every-minute check, as the platform's cron runner does
     *
     * @param string $finishedAt In UTC
     * @return void
     */
    private function cronFinishedAt(string $finishedAt): void
    {
        $resource = Bootstrap::getObjectManager()->get(ResourceConnection::class);
        self::assertInstanceOf(ResourceConnection::class, $resource);
        $resource->getConnection()->insert($resource->getTableName('cron_schedule'), [
            'job_code' => Tick::JOB_CODE,
            'status' => 'success',
            'created_at' => $finishedAt,
            'scheduled_at' => $finishedAt,
            'executed_at' => $finishedAt,
            'finished_at' => $finishedAt,
        ]);
    }

    /**
     * The names of the shop's store views, in the order the shop sorts them, joined as the page joins them
     *
     * @return string
     */
    private function storeViewNames(): string
    {
        $list = Bootstrap::getObjectManager()->get(StoreViewListInterface::class);
        self::assertInstanceOf(StoreViewListInterface::class, $list);

        return implode(', ', array_column($list->all(), 'name'));
    }
}
