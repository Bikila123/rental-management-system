import {
  Briefcase,
  Building2,
  Coffee,
  Dumbbell,
  Landmark,
  Pill,
  Scissors,
  Shirt,
  ShoppingCart,
  Smartphone,
  Sofa,
  Sparkles,
  Stethoscope,
  Store,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

export type BusinessCategory =
  | "RETAIL_STORE"
  | "CAFE"
  | "RESTAURANT"
  | "BARBERSHOP"
  | "BEAUTY_SALON"
  | "GYM"
  | "DECOR"
  | "CLOTHING"
  | "ELECTRONICS"
  | "PHARMACY"
  | "CLINIC"
  | "SUPERMARKET"
  | "BANK"
  | "OFFICE"
  | "OTHER";

export const BUSINESS_CATEGORIES: Record<BusinessCategory, { label: string; icon: LucideIcon }> = {
  RETAIL_STORE: { label: "Retail store", icon: Store },
  CAFE: { label: "Cafe", icon: Coffee },
  RESTAURANT: { label: "Restaurant", icon: UtensilsCrossed },
  BARBERSHOP: { label: "Barbershop", icon: Scissors },
  BEAUTY_SALON: { label: "Beauty salon", icon: Sparkles },
  GYM: { label: "Gym & fitness", icon: Dumbbell },
  DECOR: { label: "Decor & interiors", icon: Sofa },
  CLOTHING: { label: "Clothing & fashion", icon: Shirt },
  ELECTRONICS: { label: "Electronics", icon: Smartphone },
  PHARMACY: { label: "Pharmacy", icon: Pill },
  CLINIC: { label: "Clinic", icon: Stethoscope },
  SUPERMARKET: { label: "Supermarket", icon: ShoppingCart },
  BANK: { label: "Bank", icon: Landmark },
  OFFICE: { label: "Office", icon: Briefcase },
  OTHER: { label: "Other", icon: Building2 },
};

export type RoomType = "SHOP" | "OFFICE" | "RESTAURANT" | "KIOSK" | "STUDIO" | "HALL" | "STORAGE" | "OTHER";
export const ROOM_TYPES: Record<RoomType, string> = {
  SHOP: "Shop",
  OFFICE: "Office",
  RESTAURANT: "Restaurant space",
  KIOSK: "Kiosk",
  STUDIO: "Studio / service room",
  HALL: "Hall / large space",
  STORAGE: "Storage",
  OTHER: "Other",
};

export type RoomStatus = "VACANT" | "OCCUPIED" | "RESERVED" | "MAINTENANCE";
/**
 * Chart palette: categorical slots 1-3 of the validated reference palette (fixed
 * order) plus a neutral. Room statuses use the same colors on the floor plan and
 * in charts so a status reads the same everywhere.
 */
export const CHART_COLORS = {
  slot1: "#257de0",
  slot2: "#f47230",
  slot3: "#00b894",
  neutral: "#a3aab5",
  grid: "#e7e7e7",
  axis: "#c2c2c2",
};

export const ROOM_STATUSES: Record<RoomStatus, { label: string; tone: Tone; color: string; tile: string }> = {
  OCCUPIED: {
    label: "Occupied",
    tone: "blue",
    color: CHART_COLORS.slot1,
    tile: "border-brand-200 bg-brand-50/70 hover:border-brand-500",
  },
  RESERVED: {
    label: "Reserved",
    tone: "amber",
    color: CHART_COLORS.slot2,
    tile: "border-orange-200 bg-orange-50/70 hover:border-orange-400",
  },
  VACANT: {
    label: "Vacant",
    tone: "green",
    color: CHART_COLORS.slot3,
    tile: "border-dashed border-emerald-300 bg-white hover:border-emerald-500",
  },
  MAINTENANCE: {
    label: "Maintenance",
    tone: "slate",
    color: CHART_COLORS.neutral,
    tile: "border-slate-300 bg-slate-100 hover:border-slate-500",
  },
};

export type LeaseStatus = "ACTIVE" | "TERMINATED" | "EXPIRED";
export const LEASE_STATUSES: Record<LeaseStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Active", tone: "green" },
  TERMINATED: { label: "Terminated", tone: "red" },
  EXPIRED: { label: "Expired", tone: "slate" },
};

export const BILLING_CYCLES: Record<number, string> = {
  1: "Monthly",
  3: "Quarterly",
  6: "Every 6 months",
  12: "Yearly",
};

export type InvoiceStatus = "ISSUED" | "PARTIALLY_PAID" | "PAID" | "VOID";
export const INVOICE_STATUSES: Record<InvoiceStatus | "OVERDUE", { label: string; tone: Tone }> = {
  ISSUED: { label: "Unpaid", tone: "blue" },
  PARTIALLY_PAID: { label: "Partly paid", tone: "amber" },
  PAID: { label: "Paid", tone: "green" },
  VOID: { label: "Void", tone: "slate" },
  OVERDUE: { label: "Overdue", tone: "red" },
};

export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "MOBILE_MONEY" | "CHEQUE" | "CARD" | "OTHER";
export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  MOBILE_MONEY: "Mobile money",
  CHEQUE: "Cheque",
  CARD: "Card",
  OTHER: "Other",
};

export type MaintenanceCategory =
  | "ELECTRICAL"
  | "PLUMBING"
  | "HVAC"
  | "CLEANING"
  | "SECURITY"
  | "STRUCTURAL"
  | "ELEVATOR"
  | "OTHER";
export const MAINTENANCE_CATEGORIES: Record<MaintenanceCategory, string> = {
  ELECTRICAL: "Electrical",
  PLUMBING: "Plumbing",
  HVAC: "Heating & cooling",
  CLEANING: "Cleaning",
  SECURITY: "Security",
  STRUCTURAL: "Structural",
  ELEVATOR: "Elevator",
  OTHER: "Other",
};

export type MaintenancePriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export const MAINTENANCE_PRIORITIES: Record<MaintenancePriority, { label: string; tone: Tone }> = {
  LOW: { label: "Low", tone: "slate" },
  MEDIUM: { label: "Medium", tone: "blue" },
  HIGH: { label: "High", tone: "amber" },
  URGENT: { label: "Urgent", tone: "red" },
};

export type MaintenanceStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CANCELLED";
export const MAINTENANCE_STATUSES: Record<MaintenanceStatus, { label: string; tone: Tone }> = {
  OPEN: { label: "Open", tone: "red" },
  IN_PROGRESS: { label: "In progress", tone: "amber" },
  RESOLVED: { label: "Resolved", tone: "green" },
  CANCELLED: { label: "Cancelled", tone: "slate" },
};

export type UserRole = "OWNER" | "ADMIN" | "MANAGER" | "ACCOUNTANT";
export const USER_ROLES: Record<UserRole, { label: string; description: string }> = {
  OWNER: { label: "Owner", description: "Full access, including billing plan" },
  ADMIN: { label: "Admin", description: "Full access to data, settings and team" },
  MANAGER: { label: "Manager", description: "Buildings, rooms, tenants, leases and billing" },
  ACCOUNTANT: { label: "Accountant", description: "Invoices and payments; read-only elsewhere" },
};

export const CURRENCIES = ["USD", "EUR", "GBP", "ETB", "KES", "NGN", "ZAR", "AED", "INR"];

export type Tone = "blue" | "green" | "amber" | "red" | "slate" | "violet";

export function options<T extends string>(record: Record<T, string | { label: string }>) {
  return (Object.keys(record) as T[]).map((value) => {
    const entry = record[value];
    return { value, label: typeof entry === "string" ? entry : entry.label };
  });
}
