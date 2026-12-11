import "server-only";

import { addressMatchKey, unitFromLabel } from "@/lib/address-match";

/** The same HOA-only inheritance used when a unit has no distinct street. */
export const effectiveHomeAddressSelect = {
  id: true,
  communityId: true,
  label: true,
  addressLine1: true,
  postalCode: true,
  community: { select: { type: true, hoaProfile: { select: { addressLine1: true, postalCode: true } } } },
} as const;

type HomeAddress = {
  label: string;
  addressLine1: string | null;
  postalCode: string | null;
  community: { type: string; hoaProfile: { addressLine1: string | null; postalCode: string | null } | null };
};

/** Preserve stored ZIP+4; use ZIP5 only for matching the same delivery area. */
export function zip5(value: string | null | undefined): string | null {
  const match = /^(\d{5})(?:-\d{4})?$/.exec(value?.trim() ?? "");
  return match?.[1] ?? null;
}

export function effectiveHomeAddress(home: HomeAddress): { key: string | null; postalCode: string | null } {
  const hoa = home.community.type === "hoa" ? home.community.hoaProfile : null;
  const street = home.addressLine1?.trim() || hoa?.addressLine1;
  return {
    key: addressMatchKey(street, unitFromLabel(home.label)),
    postalCode: zip5(home.postalCode?.trim() || hoa?.postalCode),
  };
}

export function matchesHomeAddress(home: HomeAddress, key: string, postalCode: string, allowMissingPostal = false): boolean {
  const effective = effectiveHomeAddress(home);
  const postal = zip5(postalCode);
  return postal !== null && effective.key === key && (effective.postalCode === postal || (allowMissingPostal && effective.postalCode === null));
}
