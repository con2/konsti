import { IconName } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ReactElement } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router";
import { last } from "remeda";
import styled from "styled-components";

interface TabContent {
  headerText: string;
  path: string;
  element: React.ReactNode;
  icon?: IconName;
  "data-testid"?: string;
}

interface Props {
  tabContents: TabContent[];
}

export const Tabs = ({ tabContents }: Props): ReactElement => {
  const firstTab = tabContents[0];

  return (
    <>
      <TabsNav>
        <TabsList>
          {tabContents.map((t) => (
            <ListItem key={t.headerText}>
              <StyledLink to={t.path} data-testid={t["data-testid"]}>
                {t.icon && <StyledIcon icon={t.icon} aria-hidden={true} />}
                {t.headerText}
              </StyledLink>
            </ListItem>
          ))}
        </TabsList>
      </TabsNav>
      <Routes>
        {/* If no tab selected, select first tab */}
        {firstTab && (
          <Route
            path={""}
            element={<Navigate to={firstTab.path} replace={true} />}
          />
        )}
        {tabContents.map((t) => {
          return (
            <Route
              path={last(t.path.split("/"))}
              element={t.element}
              key={t.path}
            />
          );
        })}
      </Routes>
    </>
  );
};

const TabsNav = styled.nav`
  display: flex;
  border-bottom: 1px solid ${(props) => props.theme.tabBorder};
  padding-bottom: 6px;
`;

const TabsList = styled.ul`
  list-style-type: none;
  margin-left: 0;
`;

const ListItem = styled.li`
  float: left;
  padding-right: 16px;

  @media (min-width: ${(props) => props.theme.breakpointDesktopMin}) {
    padding-right: 24px;
  }
`;

const StyledLink = styled(NavLink)`
  text-decoration: none;
  font-size: ${(props) => props.theme.fontSizeNormal};
  color: ${(props) => props.theme.textInactiveTab};
  padding-bottom: 4px;

  &.active {
    color: ${(props) => props.theme.textActiveTab};
    border-bottom: 3px solid ${(props) => props.theme.textActiveTab};
  }
`;

const StyledIcon = styled(FontAwesomeIcon)`
  font-size: ${(props) => props.theme.iconSizeNormal};
  margin-right: 6px;
`;
