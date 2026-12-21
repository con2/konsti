import { TZDate } from "@date-fns/tz";
import { getMinutes } from "date-fns";
import { eventConfig } from "shared/config/eventConfig";
import { ProgramItem, SignupType } from "shared/types/models/programItem";
import { isLotterySignupProgramItem } from "shared/utils/isLotterySignupProgramItem";
import { TIMEZONE } from "shared/utils/timezone";

interface ProgramItemValidity {
  isValidMinAttendanceValue: boolean;
  isValidMaxAttendanceValue: boolean;
  minAttendanceBiggerThanMax: boolean;
  signupTypeMissing: boolean;
  lotteryItemNotStartingOnEvenHour: boolean;
  allValuesValid: boolean;
}

// Check if a program item is missing required info, like attendance limits.
// Invalid program items cannot be signed up to.
export const getProgramItemValidity = (
  programItem: ProgramItem,
): ProgramItemValidity => {
  const { noKonstiSignupIds, startTimesByParentIds } = eventConfig.get();

  const usesKonstiSignup =
    programItem.signupType === SignupType.KONSTI &&
    !noKonstiSignupIds.includes(programItem.programItemId);

  const isValidMinAttendanceValue = programItem.minAttendance > 0;

  const isValidMaxAttendanceValue =
    !usesKonstiSignup || programItem.maxAttendance > 0;

  const minAttendanceBiggerThanMax =
    programItem.minAttendance > programItem.maxAttendance &&
    programItem.maxAttendance > 0;

  const signupTypeMissing = programItem.signupType === SignupType.MISSING;

  // Lottery batches sign-ups by start time, so lottery items must start at an
  // even hour. Items with a configured parent start time are exempt: the whole
  // batch is run as one lottery at that admin-configured time.
  //
  // Read in the event timezone, not the viewer's: an even Helsinki hour is 30 or
  // 45 minutes past in a zone with a half-hour offset, which would mark every
  // lottery item invalid and hide its sign-up controls for those attendees.
  const lotteryItemNotStartingOnEvenHour =
    usesKonstiSignup &&
    isLotterySignupProgramItem(programItem) &&
    !startTimesByParentIds.has(programItem.parentId) &&
    getMinutes(new TZDate(programItem.startTime, TIMEZONE)) !== 0;

  const allValuesValid =
    isValidMinAttendanceValue &&
    isValidMaxAttendanceValue &&
    !minAttendanceBiggerThanMax &&
    !signupTypeMissing &&
    !lotteryItemNotStartingOnEvenHour;

  return {
    isValidMinAttendanceValue,
    isValidMaxAttendanceValue,
    minAttendanceBiggerThanMax,
    signupTypeMissing,
    lotteryItemNotStartingOnEvenHour,
    allValuesValid,
  };
};
