import { ReactElement, ReactNode, isValidElement, useState } from "react";
import { useTranslation } from "react-i18next";
import { partition } from "remeda";
import styled from "styled-components";
import { ExpandButton } from "client/components/ExpandButton";
import { RaisedCard } from "client/components/RaisedCard";

interface Props {
  children: ReactNode;
}

type ElementWithChildren = ReactElement<{ children?: ReactNode }>;

const isElementWithChildren = (node: unknown): node is ElementWithChildren => {
  return isValidElement(node);
};

// Each heading sits alone in its own language wrapper element
const getHeading = (child: unknown): ElementWithChildren | undefined => {
  if (!isElementWithChildren(child)) {
    return undefined;
  }
  const heading = child.props.children;
  return isElementWithChildren(heading) && heading.type === "h3"
    ? heading
    : undefined;
};

export const Expand = ({ children }: Props): ReactElement | null => {
  const { t, i18n } = useTranslation();
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  if (!children || !Array.isArray(children)) {
    return null;
  }

  const [headers, elements] = partition(
    children as ReactNode[],
    (child) => getHeading(child) !== undefined,
  );

  const header = i18n.language === "fi" ? headers[0] : headers[1];
  const headerContent = getHeading(header)?.props.children;
  const headerText = typeof headerContent === "string" ? headerContent : "";

  return (
    <Container>
      <ExpandButton
        isExpanded={isExpanded}
        showMoreText={header}
        showLessText={header}
        showMoreAriaLabel={`${t("aboutView.showMore")} ${headerText}`}
        showLessAriaLabel={`${t("aboutView.showLess")} ${headerText}`}
        ariaControls={`more-info-${headerText}`}
        onClick={() => setIsExpanded(!isExpanded)}
      />

      {isExpanded && <StyledRaisedCard>{elements}</StyledRaisedCard>}
    </Container>
  );
};

const Container = styled.div`
  h3 {
    margin: 12px 0 12px 0;
  }

  span {
    text-decoration: none;
  }
`;

const StyledRaisedCard = styled(RaisedCard)`
  margin: 0;

  /* The content is Markdown, so the leading and trailing elements vary and have
     no component of their own to carry a margin */
  > :first-child {
    margin-top: 0;
  }

  > :last-child {
    margin-bottom: 0;
  }
`;
