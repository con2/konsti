import { Locator, Page } from "@playwright/test";
import { localStorageStateKey } from "shared/constants/browserStorage";

// The slide-out navigation drawer and its links, shared by every page
export class Navigation {
  constructor(private readonly page: Page) {}

  // The drawer trigger, part of the header and so outside the routed views
  get icon(): Locator {
    return this.page.getByTestId("navigation-icon");
  }

  async open(): Promise<void> {
    await this.icon.click();
  }

  async gotoLoginPage(): Promise<void> {
    await this.open();
    await this.page.getByTestId("login-page-link").click();
  }

  async gotoProfile(): Promise<void> {
    await this.open();
    await this.page.getByTestId("link-profile").click();
  }

  async gotoProgram(): Promise<void> {
    await this.open();
    await this.page.getByRole("link", { name: "Program", exact: true }).click();
  }

  async gotoAdmin(): Promise<void> {
    await this.open();
    await this.adminLink.click();
  }

  async gotoHelper(): Promise<void> {
    await this.open();
    await this.page.getByRole("link", { name: "Helper", exact: true }).click();
  }

  async logout(): Promise<void> {
    await this.open();
    await this.page.getByRole("link", { name: "Logout" }).click();
    // Logout clears the session asynchronously; wait for it before continuing
    await this.page.waitForFunction(
      (stateKey) => localStorage.getItem(stateKey) === null,
      localStorageStateKey,
    );
  }

  get adminLink(): Locator {
    return this.page.getByRole("link", { name: "Admin", exact: true });
  }

  get loginLink(): Locator {
    return this.page.getByRole("link", { name: "Login" });
  }

  get logoutLink(): Locator {
    return this.page.getByRole("link", { name: "Logout" });
  }

  get profileLink(): Locator {
    return this.page.getByRole("link", { name: /profile/i });
  }
}
