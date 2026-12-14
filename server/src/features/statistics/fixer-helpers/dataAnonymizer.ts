import { ProgramItem } from "shared/types/models/programItem";
import { User } from "shared/types/models/user";
import { DirectSignupsForProgramItem } from "server/features/direct-signup/directSignupTypes";
import { readJson, writeJson } from "server/features/statistics/statsUtil";

export const anonymizeData = async (
  event: string,
  year: number,
): Promise<void> => {
  const users = readJson<User>(event, year, "users");
  const directSignups = readJson<DirectSignupsForProgramItem>(
    event,
    year,
    "direct-signups",
  );
  const programItems = readJson<ProgramItem>(event, year, "program-items");

  for (const user of users) {
    // Sign-ups and results refer to the user by userId, so nothing needs the name
    user.username = "<redacted>";
    // Kompassi login users have no local password
    user.password =
      user.password === "" || user.kompassiId !== "" ? "" : "<redacted>";
    user.kompassiId = user.kompassiId === "" ? "" : "<redacted>";
    user.email = user.email === "" ? "" : "<redacted>";
  }

  for (const signup of directSignups) {
    for (const userSignup of signup.userSignups) {
      // Remove sign-up message answers
      if (userSignup.message !== "") {
        userSignup.message = "<redacted>";
      }
    }
  }

  for (const programItem of programItems) {
    programItem.people = "<redacted>";
  }

  await writeJson(event, year, "users", users);
  await writeJson(event, year, "direct-signups", directSignups);
  await writeJson(event, year, "program-items", programItems);
};
