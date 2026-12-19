import { Command } from "commander";
import { db } from "server/db/mongodb";
import { runGenerators } from "server/test/test-data-generation/runGenerators";
import { runScript } from "server/utils/runScript";

const generateTestDataCli = async (): Promise<void> => {
  const commander = new Command();

  commander
    .option("-u, --users", "Generate users")
    .option("-a, --admin", "Generate admin and helper users")
    .option("-l, --lotterySignups", "Generate lottery signups")
    .option("-d, --directSignups", "Generate direct signups")
    .option("-p, --programItems", "Generate program items")
    .option("-o, --eventLog", "Generate event log items")
    .option("-c, --clean", "Clean all data");

  const options = commander.opts();

  if (process.argv.length < 3) {
    commander.help();
  }

  commander.parse(process.argv);

  // Cleaning builds the indexes once the data violating them is gone
  await db.connectToDb(undefined, undefined, {
    buildIndexes: options.clean !== true,
  });

  await runGenerators(options, { closeDb: true });
};

await runScript("Failed to generate test data", generateTestDataCli);
