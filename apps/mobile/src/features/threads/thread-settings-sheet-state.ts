import { rankModelPickerSearch } from "@t3tools/client-runtime/model-search";
import { isModelBackendAvailable } from "@t3tools/client-runtime/providerSubProviders";
import type { ModelOption, ProviderGroup } from "../../lib/modelOptions";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";

export function modelFavoriteKey(provider: ProviderInstanceId, model: string): string {
  return `${provider}:${model}`;
}

export function isCatalogModelVisible(model: ModelOption): boolean {
  return (
    !model.isUnavailable &&
    !model.isRetired &&
    isModelBackendAvailable(model.providerSubProviders, model.subtitle)
  );
}

export function searchCatalogModels(
  groups: ReadonlyArray<ProviderGroup>,
  query: string,
  favoriteKeys: ReadonlySet<string>,
) {
  return rankModelPickerSearch(
    groups.flatMap((group) => group.models),
    query,
    (option) => ({
      driverKind: option.providerDriver,
      providerDisplayName: option.providerLabel,
      name: option.label,
      slug: option.selection.model,
      shortName: option.shortName ?? "",
      subProvider: option.subtitle,
      isFavorite: favoriteKeys.has(option.key),
    }),
  ).filter(isCatalogModelVisible);
}

export function favoriteCatalogModels(
  providerGroups: ReadonlyArray<ProviderGroup>,
  favoriteKeys: ReadonlySet<string>,
): ReadonlyArray<ModelOption> {
  if (favoriteKeys.size === 0) {
    return [];
  }
  return providerGroups.flatMap((group) =>
    group.models.filter((model) => favoriteKeys.has(model.key) && isCatalogModelVisible(model)),
  );
}

export function pendingModelAfterPress(input: {
  readonly pressed: ModelOption;
  readonly pressedIsApplied: boolean;
  readonly restoreSelection?: (selection: ModelSelection) => ModelSelection;
}): ModelOption | null {
  if (input.pressedIsApplied) {
    return null;
  }
  return input.restoreSelection
    ? { ...input.pressed, selection: input.restoreSelection(input.pressed.selection) }
    : input.pressed;
}

export function canCommitPendingModel(
  pending: ModelOption,
  groups: ReadonlyArray<ProviderGroup>,
): boolean {
  return groups.some((group) =>
    group.models.some(
      (model) => model.key === pending.key && isCatalogModelVisible(model) && !model.isHidden,
    ),
  );
}

export function providerSectionIsCollapsed(input: {
  readonly defaultExpanded: boolean;
  readonly hasExpansionOverride: boolean;
}): boolean {
  return input.defaultExpanded ? input.hasExpansionOverride : !input.hasExpansionOverride;
}
