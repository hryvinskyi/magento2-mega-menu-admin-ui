<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture;

use Hryvinskyi\MegaMenu\Model\Storefront\ScriptAdapters;
use Hryvinskyi\MegaMenu\Model\Storefront\ThemeFamilies;
use Hryvinskyi\MegaMenu\Test\Integration\Fixture\BarTypeFake;
use Hryvinskyi\MegaMenuApi\Api\Data\Storefront\BarTypeInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ScriptAdaptersInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use Magento\Framework\View\Design\ThemeInterface;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\ObjectManager;

/**
 * A theme family of the test's own, which every theme belongs to, opened by the test's own script
 *
 * `register()` puts it, and its script, in the engine's registries the way a storefront module does from its
 * `di.xml`, in place of whatever the installed storefront modules registered. A test that registers it isolates the
 * application, so the next test starts without it.
 */
class SampleThemeFamily implements ThemeFamilyInterface
{
    public const CODE = 'sample';
    public const LABEL = 'Sample';
    public const BREAKPOINTS = ['small' => 480, 'large' => 1024];
    public const BAR_FROM = 'large';

    /**
     * Make this family the only registered one, and its script the only registered script
     *
     * @return void
     */
    public static function register(): void
    {
        $objects = Bootstrap::getObjectManager();
        if (!$objects instanceof ObjectManager) {
            throw new \LogicException('The test application has no test object manager.');
        }
        $objects->configure([
            ThemeFamilies::class => [
                'arguments' => ['families' => [self::CODE => ['instance' => self::class]]],
            ],
            ScriptAdapters::class => [
                'arguments' => [
                    'adapters' => [SampleScriptAdapter::CODE => ['instance' => SampleScriptAdapter::class]],
                ],
            ],
        ]);
        foreach ([ThemeFamiliesInterface::class, ThemeFamilies::class, ScriptAdaptersInterface::class,
            ScriptAdapters::class] as $type) {
            $objects->removeSharedInstance($type);
        }
    }

    /**
     * @inheritDoc
     */
    public function getCode(): string
    {
        return self::CODE;
    }

    /**
     * @inheritDoc
     */
    public function getLabel(): string
    {
        return self::LABEL;
    }

    /**
     * @inheritDoc
     */
    public function matches(ThemeInterface $theme): bool
    {
        return true;
    }

    /**
     * @inheritDoc
     */
    public function getBreakpoints(): array
    {
        return self::BREAKPOINTS;
    }

    /**
     * @inheritDoc
     */
    public function getBarFrom(): string
    {
        return self::BAR_FROM;
    }

    /**
     * @inheritDoc
     */
    public function describeBreakpoints(string $storeViews, string $breakpoints): string
    {
        return sprintf('%s: %s; a bar from %s.', $storeViews, $breakpoints, self::BAR_FROM);
    }

    /**
     * @inheritDoc
     */
    public function getDefaultAdapter(): string
    {
        return SampleScriptAdapter::CODE;
    }

    /**
     * @inheritDoc
     */
    public function getColours(): array
    {
        return ['ink' => '#333333', 'bar' => '#ffffff', 'panel' => '#ffffff', 'soft' => '#6d6d6d', 'accent' => '#c4281c'];
    }

    /**
     * @inheritDoc
     */
    public function getBarType(): BarTypeInterface
    {
        return new BarTypeFake();
    }
}
