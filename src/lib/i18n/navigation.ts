import type { TFunction } from "i18next";

export function translateNavigationLabel(label: string, t: TFunction): string {
  return t(`navigation.labels.${label}`, { defaultValue: label });
}
