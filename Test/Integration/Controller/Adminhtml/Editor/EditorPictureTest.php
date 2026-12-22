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
use Magento\Framework\App\Filesystem\DirectoryList;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\Framework\Filesystem;
use Magento\Framework\Filesystem\Directory\WriteInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The editor's answer about a picture of the media gallery a part shows: its size and its weight, read from the file
 * the path names, so the screen can say what was chosen and how large the part shows it
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorPictureTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const PICTURE = 'backend/hryvinskyi_mega_menu/editor/picture';
    private const DEFAULT_STORE_VIEW = 1;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::PICTURE;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    /**
     * The folder of the media gallery this test made, removed after it
     *
     * @var string|null
     */
    private ?string $folder = null;

    protected function tearDown(): void
    {
        if ($this->folder !== null && $this->media()->isExist($this->folder)) {
            $this->media()->delete($this->folder);
        }
        parent::tearDown();
    }

    public function testAPictureOfTheGalleryIsAnsweredWithItsSizeAndItsWeight(): void
    {
        $this->folder = 'wysiwyg/mega-menu-test-' . bin2hex(random_bytes(6));
        $media = $this->media();
        $media->create($this->folder);
        $image = imagecreatetruecolor(1200, 1500);
        self::assertNotFalse($image);
        imagepng($image, $media->getAbsolutePath($this->folder . '/weekender.png'));
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        $answer = $this->post(
            self::PICTURE . '/id/' . $menu->getId(),
            ['path' => $this->folder . '/weekender.png']
        );

        self::assertSame(
            ['picture' => [
                'width' => 1200,
                'height' => 1500,
                'bytes' => $media->stat($this->folder . '/weekender.png')['size'] ?? null,
            ]],
            $answer
        );
    }

    /**
     * @return WriteInterface
     */
    private function media(): WriteInterface
    {
        $filesystem = Bootstrap::getObjectManager()->get(Filesystem::class);
        self::assertInstanceOf(Filesystem::class, $filesystem);

        return $filesystem->getDirectoryWrite(DirectoryList::MEDIA);
    }
}
