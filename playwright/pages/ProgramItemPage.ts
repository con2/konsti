import { Locator } from "@playwright/test";
import { BasePage } from "playwright/pages/BasePage";

// The single program-item detail page (/program/item/*), including the admin
// sign-up question editor
export class ProgramItemPage extends BasePage {
  get title(): Locator {
    return this.page.getByTestId("program-item-title");
  }

  get titleLink(): Locator {
    return this.title.getByRole("link");
  }

  // The details row showing the program item's start and end time
  get timeRow(): Locator {
    return this.page
      .getByRole("heading", { name: "Time", exact: true })
      .locator("..");
  }

  get adminActionsHeading(): Locator {
    return this.page.getByRole("heading", { name: "Admin actions" });
  }

  get deleteSignupQuestionButton(): Locator {
    return this.page.getByRole("button", { name: "Delete sign-up question" });
  }

  get questionFinnishInput(): Locator {
    return this.page.getByPlaceholder("In Finnish");
  }

  get questionEnglishInput(): Locator {
    return this.page.getByPlaceholder("In English");
  }

  get questionTypeSelect(): Locator {
    return this.page.locator('select:has(option:has-text("Multiple choice"))');
  }

  // The select-option inputs have no labels, so scope via the form's headings
  get questionForm(): Locator {
    return this.page.getByText("Add additional info field").locator("..");
  }

  get addSignupQuestionButton(): Locator {
    return this.page.getByRole("button", { name: "Add sign-up question" });
  }

  async addSignupQuestion(): Promise<void> {
    await this.addSignupQuestionButton.click();
  }

  async cancel(): Promise<void> {
    await this.page.getByRole("button", { name: "Cancel" }).click();
  }

  async fillSelectOption(
    heading: "In Finnish" | "In English",
    value: string,
  ): Promise<void> {
    await this.questionForm
      .getByText(heading, { exact: true })
      .locator("..")
      .locator("input")
      .first()
      .fill(value);
  }

  async save(): Promise<void> {
    await this.page.getByRole("button", { name: "Save" }).click();
  }
}
