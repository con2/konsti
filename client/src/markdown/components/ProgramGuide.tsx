import { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { eventConfig } from "shared/config/eventConfig";

export const ProgramGuide = (): ReactNode => {
  const { i18n } = useTranslation();
  const { programGuideUrlFi, programGuideUrlEn } = eventConfig.get();
  const programGuideUrl =
    i18n.language === "fi" ? programGuideUrlFi : programGuideUrlEn;

  if (programGuideUrl) {
    return (
      <Link to={programGuideUrl} target="_blank">
        {i18n.language === "fi" ? "ohjelmaoppaassa" : "program guide"}
      </Link>
    );
  }

  return (
    <span>{i18n.language === "fi" ? "ohjelmaoppaassa" : "program guide"}</span>
  );
};
