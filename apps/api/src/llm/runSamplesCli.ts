import "dotenv/config";
import {
  ItemSchema,
  SAMPLE_FIXTURES,
  STANDARD_DECISIONS,
} from "@briefready/schema";
import {
  createConfiguredExtractionClient,
  GroqExtractionClient,
} from "./groqClient";
import { forceVagueConfirmedItemsToUnclear } from "../services/extractor";
import { verifySourceQuote } from "../services/quoteVerifier";

async function run(): Promise<void> {
  const client =
    createConfiguredExtractionClient() ?? new GroqExtractionClient();

  const selectedFixtureIds = process.argv.slice(2);

  const fixtures =
    selectedFixtureIds.length === 0
      ? SAMPLE_FIXTURES
      : SAMPLE_FIXTURES.filter((fixture) =>
          selectedFixtureIds.includes(fixture.id),
        );

  if (fixtures.length === 0) {
    throw new Error(
      `No sample fixtures selected. Available ids: ${SAMPLE_FIXTURES.map(
        (fixture) => fixture.id,
      ).join(", ")}`,
    );
  }

  for (const fixture of fixtures) {
    try {
      const candidateItems = await client.extract(fixture.rawText);

      if (candidateItems.length !== STANDARD_DECISIONS.length) {
        throw new Error(
          `Expected ${STANDARD_DECISIONS.length} items, received ${candidateItems.length}.`,
        );
      }

      const verifiedItems = candidateItems.map((item) => {
        const classificationSafeItem =
          forceVagueConfirmedItemsToUnclear(item);

        return verifySourceQuote(
          fixture.rawText,
          classificationSafeItem,
        ).item;
      });

      for (const item of verifiedItems) {
        ItemSchema.parse(item);
      }

      console.log(
        JSON.stringify(
          {
            fixture: {
              id: fixture.id,
              title: fixture.title,
            },
            items: verifiedItems,
          },
          null,
          2,
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown sample failure.";

      console.error(
        JSON.stringify(
          {
            fixture: {
              id: fixture.id,
              title: fixture.title,
            },
            error: message,
          },
          null,
          2,
        ),
      );

      process.exitCode = 1;
    }
  }
}

run().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Unknown CLI failure.";

  console.error(`P2 sample CLI failed: ${message}`);
  process.exitCode = 1;
});