<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuApi\Api\Exception\NothingToPublishException;
use Hryvinskyi\MegaMenuApi\Api\Exception\PublishRefusedException;
use Hryvinskyi\MegaMenuApi\Api\Exception\StaleDraftException;
use Hryvinskyi\MegaMenuApi\Api\Version\ReviewedPublishingInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ReviewedPublishingScheduleInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Making the stored draft of one menu live, now or at a set time, recorded against the signed-in admin; and taking
 * away a publish that waits for its time
 *
 * What goes live is the draft as the shop has it stored, never anything the request carries: the screen saves
 * first and publishes after, so what a person is looking at is what visitors are given. Who published it is read
 * from the session, as every change of a menu is.
 *
 * Holds no rule of publishing: the engine decides what the new version holds, which headers it takes, whether there
 * is anything to publish at all and whether a time is ahead, and its refusal travels on to be answered as itself.
 *
 * @phpstan-import-type PendingShape from PendingPublish
 * @phpstan-import-type MomentShape from Moments
 */
class DraftPublishing
{
    /**
     * @param ReviewedPublishingInterface $publishing
     * @param ReviewedPublishingScheduleInterface $schedule
     * @param PendingPublish $pending
     * @param Moments $moments
     * @param SignedInAdmin $admin
     */
    public function __construct(
        private readonly ReviewedPublishingInterface $publishing,
        private readonly ReviewedPublishingScheduleInterface $schedule,
        private readonly PendingPublish $pending,
        private readonly Moments $moments,
        private readonly SignedInAdmin $admin
    ) {
    }

    /**
     * Publish a menu's draft, now or at a set time
     *
     * @param int $menuId
     * @param int $revision The draft revision the admin reviewed
     * @param string $note What changed and why, for the list of versions; '' for none
     * @param \DateTimeImmutable|null $at When it goes live; null for now
     * @return array{version: int, liveFrom: MomentShape, pending: PendingShape|null} The number the new version got,
     *     the moment it is live from, and the publish that waits for its time once this one is made
     * @throws StaleDraftException When the draft changed after review
     * @throws NothingToPublishException When the draft does not differ from the version in effect
     * @throws PublishRefusedException When the time is not after now
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function publish(int $menuId, int $revision, string $note = '', ?\DateTimeImmutable $at = null): array
    {
        $actor = $this->admin->userName();
        $version = $at === null
            ? $this->publishing->publish($menuId, $actor, $note, $revision)
            : $this->schedule->publishAt($menuId, $at, $actor, $note, $revision);

        return [
            'version' => (int) $version->getNumber(),
            'liveFrom' => $this->moments->of($version->getLiveFrom() ?? $version->getSavedAt()),
            'pending' => $this->pending->of($menuId),
        ];
    }

    /**
     * Take away the publish of a menu that waits for its time
     *
     * @param int $menuId
     * @return array{pending: PendingShape|null} The publish that waits once this one is taken away
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function cancel(int $menuId): array
    {
        $this->schedule->cancel($menuId, $this->admin->userName());

        return ['pending' => $this->pending->of($menuId)];
    }
}
