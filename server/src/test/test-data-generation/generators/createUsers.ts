import { faker } from "@faker-js/faker";
import { UserGroup } from "shared/types/models/user";
import { generateGroupCode } from "server/features/user/group/groupService";
import { saveUser } from "server/features/user/userRepository";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";
import { NewUser } from "server/types/userTypes";
import { hashPassword } from "server/utils/bcrypt";
import { logger } from "server/utils/logger";

// Match the length of real registration codes from the serial generator
const SERIAL_LENGTH = 10;

// Faker can repeat a username, and the unique index would then fail the whole run
let generatedUsernameCount = 0;

const generateUsername = (): string => {
  generatedUsernameCount += 1;
  return `${faker.internet.username()}${generatedUsernameCount}`;
};

// Speed up test data generation by using same "test" password hash
let testPasswordHashPromise: ReturnType<typeof hashPassword> | undefined;

const getTestPasswordHash = async (): Promise<string> => {
  testPasswordHashPromise ??= hashPassword("test");
  return unsafelyUnwrap(await testPasswordHashPromise);
};

const saveGeneratedUser = async (
  user: Pick<NewUser, "username" | "passwordHash"> & Partial<NewUser>,
): Promise<void> => {
  unsafelyUnwrap(
    await saveUser({
      kompassiId: "",
      serial: faker.string.numeric(SERIAL_LENGTH),
      email: `${user.username}@example.local`,
      emailNotificationPermitAsked: true,
      ...user,
    }),
  );
};

const getPasswordHash = async (password?: string): Promise<string> => {
  return password === undefined
    ? await getTestPasswordHash()
    : unsafelyUnwrap(await hashPassword(password));
};

export const createAdminUser = async (password?: string): Promise<void> => {
  logger.info('Generate data for admin user "admin:test"');

  await saveGeneratedUser({
    username: "admin",
    passwordHash: await getPasswordHash(password),
    userGroup: UserGroup.ADMIN,
  });
};

export const createHelpUser = async (password?: string): Promise<void> => {
  logger.info('Generate data for help user "helper:test"');

  await saveGeneratedUser({
    username: "helper",
    passwordHash: await getPasswordHash(password),
    userGroup: UserGroup.HELPER,
  });
};

interface CreateTestUserParams {
  userNumber: number;
}

const createTestUser = async ({
  userNumber,
}: CreateTestUserParams): Promise<void> => {
  logger.info(`Generate data for user "test${userNumber}:test"`);

  await saveGeneratedUser({
    username: `test${userNumber}`,
    passwordHash: await getTestPasswordHash(),
  });
};

interface CreateTestUsersParams {
  userCount: number;
}

export const createTestUsers = async ({
  userCount,
}: CreateTestUsersParams): Promise<void> => {
  for (let i = 0; i < userCount; i += 1) {
    await createTestUser({ userNumber: i + 1 });
  }
};

interface CreateUserParams {
  groupCode: string;
  isGroupCreator: boolean;
  testUsers?: boolean;
  userNumber?: number;
}

const createUser = async ({
  groupCode,
  isGroupCreator,
  testUsers = false,
  userNumber = 0,
}: CreateUserParams): Promise<void> => {
  const passwordHash = testUsers ? await getTestPasswordHash() : "testPass"; // Skip hashing to save time

  const username = testUsers ? `group${userNumber}` : generateUsername();

  await saveGeneratedUser({
    username,
    passwordHash,
    groupCode,
    isGroupCreator,
  });
};

interface CreateUsersInGroupParams {
  groupSize: number;
  testUsers: boolean;
}

export const createUsersInGroup = async ({
  groupSize,
  testUsers,
}: CreateUsersInGroupParams): Promise<void> => {
  const groupCode = generateGroupCode();

  logger.info(`Generate data for ${groupSize} users in group ${groupCode}`);

  const promises: Promise<void>[] = [];
  for (
    let groupMemberCount = 0;
    groupMemberCount < groupSize;
    groupMemberCount++
  ) {
    promises.push(
      createUser({
        groupCode,
        isGroupCreator: groupMemberCount === 0,
        testUsers,
        userNumber: groupMemberCount + 1,
      }),
    );
  }

  await Promise.all(promises);
};

export const createIndividualUsers = async (count: number): Promise<void> => {
  logger.info(`Generate data for ${count} users`);

  const promises: Promise<void>[] = [];
  for (let i = 0; i < count; i++) {
    promises.push(
      createUser({
        groupCode: "0",
        isGroupCreator: false,
      }),
    );
  }

  await Promise.all(promises);
};
