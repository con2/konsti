import { Locator, Page } from "@playwright/test";
import { AppMessageBar } from "playwright/pages/AppMessageBar";
import { Navigation } from "playwright/pages/Navigation";
import { NotificationBar } from "playwright/pages/NotificationBar";

// Shared base for all page objects: the #main content region plus the
// navigation drawer, notification bar, and app message bar reused across flows
export class BasePage {
  static readonly adminMessageBannerTestId = "admin-message-banner";
  static readonly firstLoginNoticeTestId = "first-login-notice";

  readonly navigation: Navigation;
  readonly notificationBar: NotificationBar;
  readonly appMessageBar: AppMessageBar;

  constructor(protected readonly page: Page) {
    this.navigation = new Navigation(page);
    this.notificationBar = new NotificationBar(page);
    this.appMessageBar = new AppMessageBar(page);
  }

  get main(): Locator {
    return this.page.locator("#main");
  }

  get scrollToTopButton(): Locator {
    return this.page.getByRole("button", { name: /scroll to top/i });
  }

  // The header language dropdown, present on every page
  async selectLanguage(value: "fi" | "en"): Promise<void> {
    await this.page.locator("#language").selectOption(value);
  }

  // The app-wide temporary admin message banner (set by an admin, dismissible by anyone)
  get adminMessageBanner(): Locator {
    return this.page.getByTestId(BasePage.adminMessageBannerTestId);
  }

  // Shown in place of a routed view that threw while rendering
  get viewError(): Locator {
    return this.page.getByTestId("view-error");
  }

  // Shown in place of the whole app when it fails before it is mounted
  get appError(): Locator {
    return this.page.getByTestId("app-error");
  }

  // The registration code notice shown below the header on a user's first login
  get firstLoginNotice(): Locator {
    return this.page.getByTestId(BasePage.firstLoginNoticeTestId);
  }

  async closeFirstLoginNotice(): Promise<void> {
    await this.firstLoginNotice
      .getByRole("button", { name: /close registration code notice/i })
      .click();
  }

  async dismissAdminMessage(): Promise<void> {
    await this.adminMessageBanner
      .getByRole("button", { name: /close message/i })
      .click();
  }
}
