import { randomBytes } from 'node:crypto';
import { php, runInShop } from './shop-shell';

/** Every admin user a flow makes has this in its user name, and every role in its name: what is left behind is found by it. */
const USER_PREFIX = 'adminflowviewer';
const ROLE_NAME = 'Admin flow viewer';

/** The resources of the admin menu a viewer needs to reach the module's pages, and the module's permission to see. */
const RESOURCES = [
    'Magento_Backend::admin',
    'Magento_Backend::dashboard',
    'Magento_Backend::content',
    'Magento_Backend::content_elements',
    'Hryvinskyi_MegaMenu::view',
] as const;

/** An admin user a flow signs in as. */
export interface MadeViewer {
    readonly username: string;
    readonly password: string;
}

/**
 * The admin users of the flows that may see the module's menus and change none of them: a role with the module's
 * `::view` permission alone, and one user in it. The password is made for the run and reaches the shop's script only.
 */
export class MenusViewers {
    private readonly magentoRoot: string;

    /** @param magentoRoot The directory of the installation, which holds `app/etc` */
    constructor(magentoRoot: string) {
        this.magentoRoot = magentoRoot;
    }

    /** Makes the role and a user in it. */
    async make(): Promise<MadeViewer> {
        const viewer = { username: `${USER_PREFIX}${randomBytes(4).toString('hex')}`, password: `Aa1-${randomBytes(12).toString('hex')}` };

        await runInShop(this.magentoRoot, php([
            '$role = $objects->get(\\Magento\\Authorization\\Model\\RoleFactory::class)->create();',
            `$role->setName(${JSON.stringify(ROLE_NAME)})->setPid(0)->setRoleType('G')->setUserType(\\Magento\\Authorization\\Model\\UserContextInterface::USER_TYPE_ADMIN);`,
            '$role->save();',
            `$objects->get(\\Magento\\Authorization\\Model\\RulesFactory::class)->create()->setRoleId($role->getId())->setResources(${JSON.stringify(RESOURCES)})->saveRel();`,
            '$user = $objects->get(\\Magento\\User\\Model\\UserFactory::class)->create();',
            '$user->setData([',
            `    'username' => ${JSON.stringify(viewer.username)},`,
            "    'firstname' => 'Admin',",
            "    'lastname' => 'Viewer',",
            `    'email' => ${JSON.stringify(`${viewer.username}@example.com`)},`,
            `    'password' => ${JSON.stringify(viewer.password)},`,
            "    'is_active' => 1,",
            "    'interface_locale' => 'en_US',",
            ']);',
            '$user->setRoleId($role->getId());',
            '$user->save();',
        ].join('\n')));

        return viewer;
    }

    /** Deletes every user and every role of the flows. */
    async removeMade(): Promise<void> {
        await runInShop(this.magentoRoot, php([
            '$connection = $objects->get(\\Magento\\Framework\\App\\ResourceConnection::class)->getConnection();',
            '$users = $connection->getTableName(\'admin_user\');',
            '$roles = $connection->getTableName(\'authorization_role\');',
            `$ids = $connection->fetchCol('SELECT user_id FROM ' . $users . ' WHERE username LIKE ?', [${JSON.stringify(`${USER_PREFIX}%`)}]);`,
            'if ($ids !== []) {',
            "    $connection->delete($roles, ['user_id IN (?)' => $ids, 'role_type = ?' => 'U']);",
            "    $connection->delete($users, ['user_id IN (?)' => $ids]);",
            '}',
            `$connection->delete($roles, ['role_name = ?' => ${JSON.stringify(ROLE_NAME)}, 'role_type = ?' => 'G']);`,
        ].join('\n')));
    }
}
