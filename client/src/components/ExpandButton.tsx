import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ReactElement, ReactNode } from "react";
import styled from "styled-components";

interface Props {
  isExpanded: boolean;
  showMoreText: ReactNode;
  showLessText: ReactNode;
  showMoreAriaLabel: string;
  showLessAriaLabel: string;
  ariaControls: string;
  onClick: () => void;
}
export const ExpandButton = ({
  isExpanded,
  showMoreText,
  showLessText,
  showMoreAriaLabel,
  showLessAriaLabel,
  ariaControls,
  onClick,
}: Props): ReactElement => {
  return (
    <ButtonContainer
      role="button"
      onClick={onClick}
      aria-controls={ariaControls}
      aria-expanded={isExpanded}
      aria-label={isExpanded ? showLessAriaLabel : showMoreAriaLabel}
    >
      <ArrowIcon
        aria-hidden="true"
        icon={isExpanded ? "angle-up" : "angle-down"}
      />
      <ButtonText>{isExpanded ? showLessText : showMoreText}</ButtonText>
    </ButtonContainer>
  );
};

const ArrowIcon = styled(FontAwesomeIcon)`
  margin: 0 8px 4px 0;
  font-size: ${(props) => props.theme.iconSizeSmall};
`;

const ButtonContainer = styled.div`
  display: flex;
  align-items: center;
  cursor: pointer;
`;

const ButtonText = styled.span`
  text-decoration: underline;
`;
