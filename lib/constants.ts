// Demo user ID — used across the prototype instead of auth
// In production this would come from the session
export const DEMO_USER_ID = "demo-user-001";

export const IRS_EXPENSE_CATEGORIES = [
  { value: "ADVERTISING", label: "Advertising" },
  { value: "CAR_TRUCK", label: "Car and truck expenses" },
  { value: "COMMISSIONS", label: "Commissions and fees" },
  { value: "CONTRACT_LABOR", label: "Contract labor" },
  { value: "DEPRECIATION", label: "Depreciation" },
  { value: "INSURANCE", label: "Insurance" },
  { value: "LEGAL_PROFESSIONAL", label: "Legal and professional services" },
  { value: "OFFICE_EXPENSE", label: "Office expense" },
  { value: "RENT_LEASE", label: "Rent or lease" },
  { value: "REPAIRS", label: "Repairs and maintenance" },
  { value: "SUPPLIES", label: "Supplies" },
  { value: "TAXES_LICENSES", label: "Taxes and licenses" },
  { value: "TRAVEL", label: "Travel" },
  { value: "MEALS", label: "Meals (50% deductible)" },
  { value: "UTILITIES", label: "Utilities" },
  { value: "HOME_OFFICE", label: "Home office" },
  { value: "OTHER", label: "Other expenses" },
] as const;
