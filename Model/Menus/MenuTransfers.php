<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\DatedCampaignAccess;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Transfer\ArrivedMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Transfer\ImportedMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Transfer\MissingLinkInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidExportException;
use Hryvinskyi\MegaMenuApi\Api\Exception\MenuRefusedException;
use Hryvinskyi\MegaMenuApi\Api\Exception\NotAMenuExportException;
use Hryvinskyi\MegaMenuApi\Api\MenuExportInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuImportInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Moving menus between shops from the Menus page, each a call of the engine's export or import as the signed-in admin
 *
 * Holds no rule of a menu or of a file: the request is read (TransferRequest), the engine decides, and what it refuses
 * travels on as its exception for the endpoint to answer. An import reads the file's preview first, so a choice for a
 * link the file does not miss is refused before anything is created; nothing an import creates is live. A role that may
 * not publish imports campaigns without their dates, and the preview names those campaigns.
 *
 * @phpstan-import-type DocumentShape from MenusDocument
 * @phpstan-type PreviewMenuShape array{
 *     name: string,
 *     code: string,
 *     versions: list<string>,
 *     undated: list<string>,
 *     bar: int,
 *     withSubmenu: int,
 *     links: int,
 *     found: int
 * }
 * @phpstan-type MissingShape array{
 *     key: string,
 *     kind: string,
 *     label: string,
 *     usedIn: list<string>,
 *     address: string,
 *     suggested: string,
 *     submenu: bool,
 *     block: bool,
 *     holders: list<array{title: string, links: list<string>}>
 * }
 * @phpstan-type PreviewShape array{
 *     menus: list<PreviewMenuShape>,
 *     missing: list<MissingShape>,
 *     shop: string,
 *     exported: string
 * }
 * @phpstan-type ImportedShape array{
 *     document: DocumentShape,
 *     menus: list<array{name: string, versions: int}>,
 *     links: int
 * }
 */
class MenuTransfers
{
    /**
     * @param TransferRequest $request
     * @param MenuExportInterface $export
     * @param MenuImportInterface $import
     * @param MenuRepositoryInterface $menus
     * @param MenusDocument $document
     * @param SignedInAdmin $admin
     * @param AdminDates $dates
     * @param DatedCampaignAccess $access
     */
    public function __construct(
        private readonly TransferRequest $request,
        private readonly MenuExportInterface $export,
        private readonly MenuImportInterface $import,
        private readonly MenuRepositoryInterface $menus,
        private readonly MenusDocument $document,
        private readonly SignedInAdmin $admin,
        private readonly AdminDates $dates,
        private readonly DatedCampaignAccess $access
    ) {
    }

    /**
     * Write the export of the menu a request names, or of every menu, with the name the engine gives its file
     *
     * @param array<mixed> $params `id`, or `all=1`
     * @return array{fileName: string, text: string}
     * @throws InvalidWizardRequestException When the request names no menu
     * @throws NoSuchEntityException When no menu has the id
     */
    public function export(array $params): array
    {
        $id = $this->request->exported($params);
        $menuIds = $id === null
            ? array_map(static fn (MenuInterface $menu): int => $menu->getId(), $this->menus->getList())
            : [$id];

        return ['fileName' => $this->export->fileName($menuIds), 'text' => $this->export->export($menuIds)];
    }

    /**
     * Tell what a file holds and which of its links this shop does not have; writes nothing: `{"file"}`
     *
     * Where and when the file was exported come as the engine passed them on: the shop's host, and the day worded for
     * the admin; '' for each the file does not say plainly. `undated` names the campaigns that lose the dates the file
     * gives them, because the admin's role may not publish.
     *
     * @param array<mixed> $body
     * @return PreviewShape
     * @throws InvalidWizardRequestException When the body carries no file
     * @throws NotAMenuExportException When the file is not a menu export
     * @throws InvalidExportException When the file is a menu export with a fault
     */
    public function preview(array $body): array
    {
        $preview = $this->import->preview($this->request->file($body));
        $withDates = $this->access->mayGiveDates();

        return [
            'menus' => array_map(
                static fn (ImportedMenuInterface $menu): array => [
                    'name' => $menu->getName(),
                    'code' => $menu->getCode(),
                    'versions' => $menu->getVersionNames(),
                    'undated' => $withDates ? [] : $menu->getDatedCampaigns(),
                    'bar' => $menu->getBarItems(),
                    'withSubmenu' => $menu->getBarItemsWithSubmenu(),
                    'links' => $menu->getLinks(),
                    'found' => $menu->getLinksFound(),
                ],
                $preview->getMenus()
            ),
            'missing' => array_map(
                static fn (MissingLinkInterface $link): array => [
                    'key' => $link->getKey(),
                    'kind' => $link->getKind(),
                    'label' => $link->getLabel(),
                    'usedIn' => $link->getUsedIn(),
                    'address' => $link->getAddress(),
                    'suggested' => $link->getSuggestedChoice()->value,
                    'submenu' => $link->takesSubmenu(),
                    'block' => $link->takesBlock(),
                    'holders' => $link->getHolders(),
                ],
                $preview->getMissingLinks()
            ),
            'shop' => $preview->getShop(),
            'exported' => $preview->getExportedAt() === '' ? '' : $this->dates->dateWithYear($preview->getExportedAt()),
        ];
    }

    /**
     * Import a file's menus as drafts with the admin's choices: `{"file", "choices": {key: code}}`
     *
     * @param array<mixed> $body
     * @return ImportedShape The fresh document, the name and the number of versions of each menu created in the
     *     file's order, and how many links arrived with them all, as the engine reports them
     * @throws InvalidWizardRequestException When the body carries no file, or a choice that does not hold
     * @throws NotAMenuExportException When the file is not a menu export
     * @throws InvalidExportException When the file is a menu export with a fault
     * @throws MenuRefusedException When another menu takes an identifier at the same moment
     * @throws AuthenticationException When no admin is signed in
     * @throws NoSuchEntityException When a menu was removed while the document was read
     */
    public function import(array $body): array
    {
        $file = $this->request->file($body);
        $preview = $this->import->preview($file);
        $choices = $this->request->choices(
            $body,
            array_map(static fn (MissingLinkInterface $link): string => $link->getKey(), $preview->getMissingLinks())
        );
        $arrived = $this->import->import(
            $file,
            $choices,
            $this->admin->userName(),
            $this->access->mayGiveDates()
        );

        return [
            'document' => $this->document->build(),
            'menus' => array_map(
                static fn (ArrivedMenuInterface $menu): array => [
                    'name' => $menu->getMenu()->getName(),
                    'versions' => $menu->getVersions(),
                ],
                $arrived
            ),
            'links' => array_sum(array_map(static fn (ArrivedMenuInterface $menu): int => $menu->getLinks(), $arrived)),
        ];
    }
}
