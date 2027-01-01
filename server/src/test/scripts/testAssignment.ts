import { addHours } from "date-fns";
import { eventConfig } from "shared/config/eventConfig";
import { AssignmentAlgorithm } from "shared/config/eventConfigTypes";
import { isEnumValue } from "shared/utils/isEnumValue";
import { getServerEnv } from "server/config/serverEnv";
import { db } from "server/db/mongodb";
import { runAssignment } from "server/features/assignment/run-assignment/runAssignment";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";
import { runScript } from "server/utils/runScript";

const testAssignment = async (
  assignmentAlgorithm: AssignmentAlgorithm,
): Promise<void> => {
  const assignmentTime = addHours(
    new Date(eventConfig.get().eventStartTime),
    3,
  ).toISOString();
  unsafelyUnwrap(
    await runAssignment({
      assignmentAlgorithm,
      assignmentTime,
    }),
  );
};

const getAssignmentAlgorithm = (
  userParameter: string | undefined,
): AssignmentAlgorithm => {
  const algorithms = Object.values(AssignmentAlgorithm);
  if (
    userParameter !== undefined &&
    isEnumValue(AssignmentAlgorithm, userParameter)
  ) {
    return userParameter;
  }
  // eslint-disable-next-line no-restricted-syntax -- Test script
  throw new Error(`Give valid algorithm parameter: ${algorithms.join(", ")}`);
};

const init = async (): Promise<void> => {
  if (getServerEnv().NODE_ENV === "production") {
    // eslint-disable-next-line no-restricted-syntax -- Test script
    throw new Error("Attendee allocation not allowed in production");
  }

  const userParameter = process.argv[2];
  const assignmentAlgorithm = getAssignmentAlgorithm(userParameter);

  await db.connectToDb();
  await testAssignment(assignmentAlgorithm);
};

await runScript("Failed to run test assignment", init);
