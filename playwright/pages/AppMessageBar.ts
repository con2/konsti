import { Locator, Page } from "@playwright/test";

// The app-wide bar of error toasts and notices, each dismissed with its close
// button
export class AppMessageBar {
  static readonly testId = "app-message";

  constructor(private readonly page: Page) {}

  get items(): Locator {
    return this.page.getByTestId(AppMessageBar.testId);
  }

  get networkError(): Locator {
    return this.items.filter({ hasText: /network error/i });
  }

  get apiError(): Locator {
    return this.items.filter({ hasText: /error while calling/i });
  }

  // Shown when a stored session is rejected and the app signs the user out
  get sessionExpired(): Locator {
    return this.items.filter({ hasText: /session has expired/i });
  }

  // Labelled as a notification only when shown as a notice, not an error
  get closeSessionExpiredButton(): Locator {
    return this.sessionExpired.getByRole("button", {
      name: /close notification/i,
    });
  }

  // Shown when login is closed and the app signs the user out
  get loginDisabled(): Locator {
    return this.items.filter({ hasText: /login is currently disabled/i });
  }

  // Labelled as an error only when shown as an error, not a notice
  get closeLoginDisabledButton(): Locator {
    return this.loginDisabled.getByRole("button", { name: /close error/i });
  }

  async dismissNetworkError(): Promise<void> {
    await this.networkError
      .getByRole("button", { name: /close error/i })
      .click();
  }
}
