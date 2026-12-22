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
use Hryvinskyi\MegaMenuApi\Api\Exception\MenuRefusedException;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuManagementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The actions of the Menus page, each a call of the engine's menu management as the signed-in admin, answered with
 * the page's fresh document
 *
 * Holds no rule of a menu: the body is read (MenuRequest), the engine decides, and what it refuses travels on as its
 * exception for the endpoint to answer.
 *
 * @phpstan-import-type DocumentShape from MenusDocument
 */
class MenuWrites
{
    /**
     * @param MenuRequest $request
     * @param MenuManagementInterface $management
     * @param MenuRepositoryInterface $menus
     * @param HeaderPlacementInterface $headers
     * @param MenusDocument $document
     * @param SignedInAdmin $admin
     * @param MenuStarter $starter
     */
    public function __construct(
        private readonly MenuRequest $request,
        private readonly MenuManagementInterface $management,
        private readonly MenuRepositoryInterface $menus,
        private readonly HeaderPlacementInterface $headers,
        private readonly MenusDocument $document,
        private readonly SignedInAdmin $admin,
        private readonly MenuStarter $starter
    ) {
    }

    /**
     * Create a draft or retry its initial proposal by saved menu id.
     *
     * @param array<mixed> $body
     * @return array{document: DocumentShape, id: int, queued?: bool}
     * @throws InvalidWizardRequestException When the body does not hold
     * @throws MenuRefusedException When the engine refuses the new menu
     * @throws AuthenticationException When no admin is signed in
     * @throws NoSuchEntityException When a menu was removed while the document was read
     */
    public function create(array $body): array
    {
        $result = $this->starter->start($body, $this->admin->userName());

        return $result + ['document' => $this->document->build()];
    }

    /**
     * Rename a menu: `{"id", "name"}`; its identifier stays as it is
     *
     * @param array<mixed> $body
     * @return array{document: DocumentShape}
     * @throws InvalidWizardRequestException When the body does not hold
     * @throws MenuRefusedException When the engine refuses the name
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function rename(array $body): array
    {
        $this->management->rename(
            $this->request->menuId($body),
            $this->request->name($body),
            $this->admin->userName()
        );

        return ['document' => $this->document->build()];
    }

    /**
     * Copy a menu: `{"id"}`
     *
     * @param array<mixed> $body
     * @return array{document: DocumentShape, id: int} The document and the copy's id
     * @throws InvalidWizardRequestException When the body does not hold
     * @throws MenuRefusedException When no free identifier could be taken
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function duplicate(array $body): array
    {
        $copy = $this->management->duplicate($this->request->menuId($body), $this->admin->userName());

        return ['document' => $this->document->build(), 'id' => $copy->getId()];
    }

    /**
     * Delete a menu: `{"id"}`
     *
     * @param array<mixed> $body
     * @return array{document: DocumentShape, stores: list<string>} The document and the names of the store views
     *     whose header showed the menu, which show the theme's own menu again
     * @throws InvalidWizardRequestException When the body does not hold
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function delete(array $body): array
    {
        $menuId = $this->menus->get($this->request->menuId($body))->getId();
        $held = array_flip($this->headers->storeIdsOf($menuId));
        $this->management->delete($menuId, $this->admin->userName());
        $document = $this->document->build();
        $stores = [];
        foreach ($document['headers'] as $header) {
            if ($header['active'] && $header['enabled'] && isset($held[$header['id']])) {
                $stores[] = $header['name'];
            }
        }

        return ['document' => $document, 'stores' => $stores];
    }
}
