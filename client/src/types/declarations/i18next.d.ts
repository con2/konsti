import "i18next";
import { defaultNS, resources } from "client/utils/i18n";

// Each string is typed as the union of its translations, so t() requires the
// params any language uses: some are needed in only one of them
type MergeLocales<A, B> = {
  readonly [Key in keyof A & keyof B]: A[Key] extends string
    ? A[Key] | B[Key]
    : MergeLocales<A[Key], B[Key]>;
};

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: typeof defaultNS;
    resources: MergeLocales<(typeof resources)["en"], (typeof resources)["fi"]>;

    // By default, t function can return null and we don't need that since translation keys are type safe
    // https://www.i18next.com/overview/typescript#argument-of-type-defaulttfuncreturn-is-not-assignable-to-parameter-of-type-xyz
    returnNull: false;
  }
}
