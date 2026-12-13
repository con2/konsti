import { isAfter } from "date-fns";
import { ReactElement, memo } from "react";
import { useTranslation } from "react-i18next";
import styled, { css, keyframes } from "styled-components";
import { config } from "shared/config";
import {
  ProgramItem,
  ProgramItemSignupStrategy,
  SignupType,
  State,
  UserSignup,
} from "shared/types/models/programItem";
import { SignupQuestion } from "shared/types/models/settings";
import { UserGroup } from "shared/types/models/user";
import { getProgramItemValidity } from "shared/utils/getProgramItemValidity";
import { isDirectSignupAlwaysOpen } from "shared/utils/isDirectSignupAlwaysOpen";
import { getDirectSignupEndTime } from "shared/utils/signupTimes";
import { RaisedCard } from "client/components/RaisedCard";
import { theme } from "client/theme";
import { getProgramTypeSelectOptions } from "client/utils/getProgramTypeSelectOptions";
import { useTimeNow } from "client/utils/useTimeNow";
import {
  DirectSignupWithProgramItem,
  LotterySignupWithProgramItem,
} from "client/views/my-program-items/myProgramItemsSlice";
import { ProgramItemErrors } from "client/views/program-item/ProgramItemErrors";
import { ProgramItemBody } from "client/views/program-item/body/ProgramItemBody";
import { ProgramItemStatusMessage } from "client/views/program-item/components/ProgramItemStatusMessage";
import { ProgramItemHead } from "client/views/program-item/head/ProgramItemHead";
import {
  isAlreadyDirectySigned,
  isAlreadyLotterySigned,
} from "client/views/program-item/programItemUtils";
import { ProgramItemSignup } from "client/views/program-item/signup/ProgramItemSignup";

interface Props {
  programItem: ProgramItem;
  signups: UserSignup[];
  signupStrategy: ProgramItemSignupStrategy;
  lotterySignups: readonly LotterySignupWithProgramItem[];
  directSignups: readonly DirectSignupWithProgramItem[];
  isAlwaysExpanded: boolean;
  username: string;
  loggedIn: boolean;
  userGroup: UserGroup;
  publicSignupQuestion: SignupQuestion | undefined;
  isRecentlyViewed: boolean;
}

export const ProgramItemEntry = memo(function ProgramItemEntryComponent({
  programItem,
  signups,
  signupStrategy,
  lotterySignups,
  directSignups,
  isAlwaysExpanded,
  username,
  loggedIn,
  userGroup,
  publicSignupQuestion,
  isRecentlyViewed,
}: Props): ReactElement {
  const { t } = useTranslation();
  const timeNow = useTimeNow();
  const { noKonstiSignupIds } = config.event();

  const usesKonstiSignup =
    programItem.signupType === SignupType.KONSTI &&
    !noKonstiSignupIds.includes(programItem.programItemId);
  const signupNotRequired = programItem.signupType === SignupType.NOT_REQUIRED;
  const signupRequired = usesKonstiSignup && !signupNotRequired;

  const signupAlwaysOpen = isDirectSignupAlwaysOpen(programItem);
  const isDirectSignupMode =
    signupStrategy === ProgramItemSignupStrategy.DIRECT || signupAlwaysOpen;

  const isDirectlySignedCurrentProgramItem = isAlreadyDirectySigned(
    programItem,
    directSignups,
  );
  const isLotterySignedForCurrentProgramItem = isAlreadyLotterySigned(
    programItem,
    lotterySignups,
  );

  const cancelled = programItem.state === State.CANCELLED;

  const isProgramItemSigned = isDirectSignupMode
    ? isDirectlySignedCurrentProgramItem
    : isLotterySignedForCurrentProgramItem;

  const tags = [];
  if (getProgramTypeSelectOptions().length > 1) {
    tags.push(t(`programType.${programItem.programType}`));
  }
  if (programItem.gameSystem) {
    tags.push(programItem.gameSystem);
  }
  if (config.client().activeLanguages.length > 1) {
    programItem.languages.map((language) => {
      tags.push(t(`programItemLanguage.${language}`));
    });
  }

  const {
    isValidMinAttendanceValue,
    isValidMaxAttendanceValue,
    minAttendanceBiggerThanMax,
    signupTypeMissing,
    lotteryItemNotStartingOnEvenHour,
    allValuesValid,
  } = getProgramItemValidity(programItem);

  const isDirectSignupOver = isAfter(
    timeNow,
    getDirectSignupEndTime(programItem),
  );

  const showCancelledMessage = cancelled;
  // Must match the case where the help text renders nothing: an item excluded
  // from Konsti sign-up by its id that is not a revolving door item
  const hasNoSignupHelpText =
    programItem.signupType === SignupType.KONSTI &&
    !usesKonstiSignup &&
    !programItem.revolvingDoor;
  // After direct sign-up has ended, only signed-up users have content to show
  // in the sign-up section (the admission ticket link)
  const hasSignupContent = isDirectSignupOver
    ? isDirectlySignedCurrentProgramItem
    : !hasNoSignupHelpText;
  const showSignupSection = allValuesValid && !cancelled && hasSignupContent;

  return (
    <StyledCard
      isHighlighted={isProgramItemSigned}
      $recentlyViewed={isRecentlyViewed}
      data-testid="program-item-container"
    >
      <ProgramItemHead
        programItem={programItem}
        signups={signups}
        username={username}
        loggedIn={loggedIn}
        userGroup={userGroup}
        allValuesValid={allValuesValid}
        signupRequired={signupRequired}
        isDirectSignupMode={isDirectSignupMode}
        publicSignupQuestion={publicSignupQuestion}
        cancelled={cancelled}
      />

      {!allValuesValid && (
        <ProgramItemErrors
          isValidMinAttendanceValue={isValidMinAttendanceValue}
          isValidMaxAttendanceValue={isValidMaxAttendanceValue}
          minAttendanceBiggerThanMax={minAttendanceBiggerThanMax}
          signupTypeMissing={signupTypeMissing}
          lotteryItemNotStartingOnEvenHour={lotteryItemNotStartingOnEvenHour}
          programType={programItem.programType}
        />
      )}

      <ProgramItemBody
        programItem={programItem}
        isAlwaysExpanded={isAlwaysExpanded}
        endOfCard={!showCancelledMessage && !showSignupSection}
      />

      {showCancelledMessage && (
        <ProgramItemStatusMessage data-testid="program-item-cancelled">
          {t("signup.cancelled", {
            PROGRAM_TYPE: t(`programTypeSingular.${programItem.programType}`),
          })}
        </ProgramItemStatusMessage>
      )}

      {showSignupSection && (
        <ProgramItemSignup
          signupStrategy={signupStrategy}
          lotterySignups={lotterySignups}
          directSignups={directSignups}
          programItem={programItem}
          attendees={signups.length}
          usesKonstiSignup={usesKonstiSignup}
          signupRequired={signupRequired}
          isDirectSignupOver={isDirectSignupOver}
        />
      )}
    </StyledCard>
  );
});

// Brief glow to point out a just-viewed item on returning to the list. Holds at
// full for a moment, then fades out over the card's resting shadow so nothing
// snaps when it ends.
const recentlyViewedFlash = keyframes`
  0%,
  25% {
    box-shadow:
      0 0 0 2px ${theme.borderActive},
      ${theme.shadowLower};
  }
  100% {
    box-shadow:
      0 0 0 2px transparent,
      ${theme.shadowLower};
  }
`;

const StyledCard = styled(RaisedCard)<{ $recentlyViewed: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: ${(props) => props.theme.textLighter};

  ${(props) =>
    props.$recentlyViewed &&
    css`
      animation: ${recentlyViewedFlash} 0.8s ease-out;
    `}
`;
