import { ReactElement } from "react";
import { eventConfig } from "shared/config/eventConfig";
import { ScrollToTopButton } from "client/components/ScrollToTopButton";
import Instructions from "client/markdown/KonstiInstructions.mdx";

export const InstructionsView = (): ReactElement => {
  return (
    <>
      <Instructions
        eventName={eventConfig.get().eventName}
        eventYear={eventConfig.get().eventYear}
      />
      <ScrollToTopButton />
    </>
  );
};
