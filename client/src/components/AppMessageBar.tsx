import { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { DismissibleBanner } from "client/components/DismissibleBanner";
import { HighlightStyle } from "client/components/componentStyles";
import { ApiErrorType, AppMessage } from "client/types/appMessageTypes";
import { useAppDispatch, useAppSelector } from "client/utils/hooks";
import { removeAppMessage } from "client/views/admin/adminSlice";

export const AppMessageBar = (): ReactElement | null => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const appMessages = useAppSelector((state) => state.admin.appMessages);

  if (appMessages.length === 0) {
    return null;
  }

  // Messages are stored as translation keys so removal matching survives
  // language switches; translate here at render time
  const getText = (appMessage: AppMessage): string => {
    if (appMessage.messageKey === ApiErrorType.API_ERROR) {
      return t(appMessage.messageKey, {
        method: appMessage.method,
        url: appMessage.url,
        errorReason: t(appMessage.errorReason),
      });
    }
    return t(appMessage.messageKey);
  };

  const messageList = appMessages.map((appMessage) => {
    const text = getText(appMessage);
    return (
      <DismissibleBanner
        key={text}
        data-testid="app-message"
        icon="triangle-exclamation"
        highlightStyle={HighlightStyle.WARN}
        dismissAriaLabel={t("iconAltText.closeError")}
        onDismiss={() => {
          dispatch(removeAppMessage(appMessage));
        }}
      >
        <span>{text}</span>
      </DismissibleBanner>
    );
  });

  return <div>{messageList}</div>;
};
