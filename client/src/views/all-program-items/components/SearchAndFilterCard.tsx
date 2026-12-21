import { Dispatch, ReactElement, SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { eventConfig } from "shared/config/eventConfig";
import {
  AgeGroup,
  Language,
  ProgramType,
  Tag,
} from "shared/types/models/programItem";
import { isEnumValue } from "shared/utils/isEnumValue";
import { Checkbox } from "client/components/Checkbox";
import { ControlledInput } from "client/components/ControlledInput";
import { MultiSelectDropdown } from "client/components/MultiSelectDropdown";
import { ProgramTypeSelection } from "client/components/ProgramTypeSelection";
import { RadioButton } from "client/components/RadioButton";
import { RadioButtonGroup } from "client/components/RadioButtonGroup";
import { RaisedCard } from "client/components/RaisedCard";
import { useAppSelector } from "client/utils/hooks";
import { SessionStorageValue } from "client/utils/sessionStorage";
import { selectProgramTypeForTexts } from "client/views/admin/adminSlice";
import {
  selectAgeGroups,
  selectLanguages,
  selectTags,
} from "client/views/all-program-items/allProgramItemsSlice";
import { RevolvingDoorProgramItemsInfo } from "client/views/all-program-items/components/RevolvingDoorProgramItemsInfo";
import { StartingTimeOption } from "client/views/all-program-items/programListUtils";

interface Props {
  selectedTags: (Tag | Language | AgeGroup)[];
  setSelectedTags: Dispatch<SetStateAction<(Tag | Language | AgeGroup)[]>>;
  selectedStartingTime: StartingTimeOption;
  setSelectedStartingTime: Dispatch<SetStateAction<StartingTimeOption>>;
  searchTerm: string;
  setSearchTerm: Dispatch<SetStateAction<string>>;
  hideFullItems: boolean;
  setHideFullItems: Dispatch<SetStateAction<boolean>>;
}

export const SearchAndFilterCard = ({
  selectedTags,
  setSelectedTags,
  selectedStartingTime,
  setSelectedStartingTime,
  searchTerm,
  setSearchTerm,
  hideFullItems,
  setHideFullItems,
}: Props): ReactElement => {
  const { t } = useTranslation();
  const programTypeForTexts = useAppSelector(selectProgramTypeForTexts);
  const activeProgramTypes = useAppSelector(
    (state) => state.admin.activeProgramTypes,
  );

  // The search matches the game system field, so advertise it in the
  // placeholder whenever tabletop RPGs are among the listed program types
  // (an empty selection means all program types)
  const searchIncludesRpgs =
    activeProgramTypes.length === 0 ||
    activeProgramTypes.includes(ProgramType.TABLETOP_RPG);
  const tagFilters = useAppSelector(selectTags);
  const ageGroupFilters = useAppSelector(selectAgeGroups);
  const languageFilters = useAppSelector(selectLanguages);

  const tagOptions = [
    languageFilters.map((filter) => ({
      value: filter,
      title: t(`programItemLanguage.${filter}`),
    })),
    tagFilters.map((filter) => ({
      value: filter,
      title: t(`tags.${filter}`),
    })),
    ageGroupFilters.map((filter) => ({
      value: filter,
      title: t(`ageGroup.${filter}`),
    })),
  ].flat();

  const allProgramItemsLabel = t("allProgramItems", {
    PROGRAM_TYPE: t(`programTypePlural.${programTypeForTexts}`),
  });

  const toggleTag = (tag: string): void => {
    if (
      !isEnumValue(Tag, tag) &&
      !isEnumValue(Language, tag) &&
      !isEnumValue(AgeGroup, tag)
    ) {
      return;
    }
    const nextTags = selectedTags.includes(tag)
      ? selectedTags.filter((selected) => selected !== tag)
      : [...selectedTags, tag];
    setSelectedTags(nextTags);
    sessionStorage.setItem(
      SessionStorageValue.ALL_PROGRAM_ITEMS_TAG,
      JSON.stringify(nextTags),
    );
  };

  const clearTags = (): void => {
    setSelectedTags([]);
    sessionStorage.removeItem(SessionStorageValue.ALL_PROGRAM_ITEMS_TAG);
  };

  return (
    <Container>
      <InputContainer>
        <StyledLabel htmlFor="programTypeSelection">
          {t("selectedProgramType")}
        </StyledLabel>
        <ProgramTypeSelection id="programTypeSelection" />
      </InputContainer>

      {eventConfig.get().enableTagDropdown && (
        <InputContainer>
          <StyledLabel htmlFor="tagSelection">{t("chooseTag")}</StyledLabel>
          <MultiSelectDropdown
            id="tagSelection"
            options={tagOptions}
            selectedValues={selectedTags}
            onToggle={toggleTag}
            onClear={clearTags}
            placeholder={allProgramItemsLabel}
            testId="tag-filter"
          />
        </InputContainer>
      )}

      <InputContainer>
        <StyledLegend>{t("startingTime")}</StyledLegend>
        <RadioButtonGroup>
          {Object.entries(StartingTimeOption)
            .filter(
              ([_, val]) =>
                eventConfig.get().enableRevolvingDoor ||
                val !== StartingTimeOption.REVOLVING_DOOR,
            )
            .map(([key, val]) => {
              return (
                <RadioButton
                  checked={selectedStartingTime === val}
                  key={key}
                  id={key}
                  label={t(val)}
                  onChange={() => {
                    setSelectedStartingTime(val);
                    sessionStorage.setItem(
                      SessionStorageValue.ALL_PROGRAM_ITEMS_STARTING_TIME,
                      val,
                    );
                  }}
                />
              );
            })}
        </RadioButtonGroup>
      </InputContainer>

      <InputContainer>
        <StyledLabel htmlFor="find">{t("find")}</StyledLabel>
        <ControlledInput
          id="find"
          value={searchTerm}
          onChange={(event) => {
            setSearchTerm(event.target.value);
          }}
          placeholder={t(
            searchIncludesRpgs ? "searchWithTitleOrSystem" : "searchWithTitle",
            {
              PROGRAM_TYPE: t(`programTypeGenetive.${programTypeForTexts}`),
            },
          )}
          resetValue={() => {
            setSearchTerm("");
          }}
        />
      </InputContainer>
      <InputContainer>
        <Checkbox
          checked={hideFullItems}
          onChange={() => {
            const nextValue = !hideFullItems;
            setHideFullItems(nextValue);
            sessionStorage.setItem(
              SessionStorageValue.ALL_PROGRAM_ITEMS_HIDE_FULL,
              JSON.stringify(nextValue),
            );
          }}
          id="hide-full-items"
          label={t("hideFullItems")}
        />
      </InputContainer>
      {selectedStartingTime === StartingTimeOption.REVOLVING_DOOR && (
        <RevolvingDoorProgramItemsInfoContainer>
          <RevolvingDoorProgramItemsInfo />
        </RevolvingDoorProgramItemsInfoContainer>
      )}
    </Container>
  );
};

const Container = styled(RaisedCard)`
  display: grid;
  row-gap: 16px;
  column-gap: 24px;
  grid-template-columns: 1fr 1fr;

  @media (max-width: ${(props) => props.theme.breakpointPhone}) {
    grid-template-columns: 1fr;
  }
`;

const StyledLabel = styled.label`
  padding: 0 0 2px 4px;
  font-size: ${(props) => props.theme.fontSizeSmall};
`;

const StyledLegend = styled.legend`
  padding: 0 0 2px 4px;
  font-size: ${(props) => props.theme.fontSizeSmall};
`;

const InputContainer = styled.div`
  display: flex;
  flex-direction: column;
`;

const RevolvingDoorProgramItemsInfoContainer = styled.div`
  grid-column: 1/-1;
`;
