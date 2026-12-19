import { User } from "shared/types/models/user";
import { findUserByUserId } from "server/features/user/userRepository";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";

export const getSavedUser = async (userId: string): Promise<User> => {
  const user = unsafelyUnwrap(await findUserByUserId(userId));
  if (!user) {
    // eslint-disable-next-line no-restricted-syntax -- Test helper
    throw new Error(`Test user ${userId} has not been saved`);
  }
  return user;
};
