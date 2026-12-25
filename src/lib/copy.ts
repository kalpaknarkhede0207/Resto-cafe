export const ACCENT_PRESETS: Record<
  string,
  { label: string; light: string; dark: string; softLight: string; softDark: string; swatch: string }
> = {
  terracotta: {
    label: "Terracotta Brass",
    light: "#C25934",
    dark: "#E07B52",
    softLight: "#FCEEE7",
    softDark: "#361D14",
    swatch: "#C25934",
  },
  forest: {
    label: "Forest Pine",
    light: "#1F6E4A",
    dark: "#34B37A",
    softLight: "#E6F4EC",
    softDark: "#102B1F",
    swatch: "#1F6E4A",
  },
  espresso: {
    label: "Espresso Gold",
    light: "#9A6700",
    dark: "#E3B341",
    softLight: "#FBF3DC",
    softDark: "#33250A",
    swatch: "#9A6700",
  },
  slate: {
    label: "Royal Slate",
    light: "#3157A8",
    dark: "#6C95EB",
    softLight: "#EAF0FC",
    softDark: "#15233E",
    swatch: "#3157A8",
  },
};

export const WAITER_REASON_META: Record<string, { label: string; short: string }> = {
  WATER: { label: "Water Refill", short: "Water" },
  BILL: { label: "Bill Please", short: "Bill" },
  CUTLERY: { label: "Cutlery / Napkins", short: "Cutlery" },
  HELP: { label: "Table Assistance", short: "Help" },
};

export const TABLE_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  EMPTY: { label: "Available", badgeClass: "status-neutral" },
  SEATED: { label: "Seated", badgeClass: "status-info" },
  ORDERING: { label: "Dining / Active", badgeClass: "status-ok" },
  BILL_REQUESTED: { label: "Bill Requested", badgeClass: "status-urgent" },
};

export const EXPENSE_CATEGORIES = [
  "Ingredients",
  "Staff",
  "Utilities",
  "Packaging",
  "Maintenance",
  "Other",
];
