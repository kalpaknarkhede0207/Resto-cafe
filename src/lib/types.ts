export interface ModifierOption {
  label: string;
  priceDelta: number;
}

export interface ModifierGroup {
  name: string;
  required?: boolean;
  multiSelect?: boolean;
  options: ModifierOption[];
}

export interface SerializedSettings {
  id: string;
  name: string;
  tagline: string;
  monogram: string;
  logoUrl: string | null;
  accentPreset: "terracotta" | "forest" | "espresso" | "slate" | string;
  currencySymbol: string;
  locale: string;
  gstEnabled: boolean;
  gstPercent: number;
  gstin: string | null;
  upiId: string;
  upiPayeeName: string;
  thermalPaperWidth: "58mm" | "80mm" | string;
  receiptFooter: string;
  prepWarnMinutes: number;
  prepUrgentMinutes: number;
  whatsappUdhaarTpl: string;
  whatsappBirthdayTpl: string;
  autoPromoteQueue: boolean;
  msgQueued: string;
  msgInProcess: string;
  msgDelivered: string;
  publicBaseUrl: string | null;
  googleReviewEnabled: boolean;
  googleReviewUrl: string | null;
  googleReviewMinStars: number;
  adminEmail: string;
}

export interface OfferConfigDTO {
  id: string;
  isActive: boolean;
  title: string;
  discountType: "PERCENT" | "FLAT" | string;
  discountValue: number;
  minOrderAmount: number;
  stampEnabled: boolean;
  stampTarget: number;
  stampMinBill: number;
  stampRewardPercent: number;
  stampMaxDiscount: number;
  stampRewardText: string;
}

export interface PromoOfferDTO {
  id: string;
  title: string;
  kind: "DISCOUNT" | "STAMP" | string;
  discountType: "PERCENT" | "FLAT" | string;
  discountValue: number;
  minOrderAmount: number;
  stampTarget: number | null;
  rewardText: string | null;
  isActive: boolean;
  createdAt: string;
  activeShift?: { id: string; clockInAt: string } | null;
  hoursToday?: number;
  hours7d?: number;
  callsHandled7d?: number;
  avgAckSeconds?: number | null;
  avgResolveSeconds?: number | null;
}

export interface CashRegisterSessionDTO {
  id: string;
  dateKey: string;
  status: "OPEN" | "CLOSED" | string;
  openingCash: number;
  closingCashActual: number | null;
  expectedCash: number;
  variance: number | null;
  cashSales: number;
  upiSales: number;
  udhaarAdded: number;
  cashExpenses: number;
  totalOrders: number;
  totalRevenue: number;
  totalTax: number;
  totalDiscount: number;
  note: string | null;
  openedAt: string;
  closedAt: string | null;
}

export interface FloorTableDTO {
  id: string;
  code: string;
  label: string;
  zone: string;
  seats: number;
  shape: "rounded" | "round" | "rect" | string;
  posX: number;
  posY: number;
  status: "EMPTY" | "SEATED" | "ORDERING" | "BILL_REQUESTED" | string;
  assignedTo: string | null;
  activeOrderCount?: number;
  unpaidTotal?: number;
  hasOpenWaiterCall?: boolean;
}

export interface MenuItemDTO {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  prepMinutes: number;
  imageUrl: string | null;
  modifiersJson: string;
  trackInventory?: boolean;
  stockQty?: number | null;
  lowStockThreshold?: number;
}

export interface MenuCategoryDTO {
  id: string;
  name: string;
  sortOrder: number;
  items: MenuItemDTO[];
}

export interface OrderItemDTO {
  id: string;
  menuItemId: string | null;
  name: string;
  unitPrice: number;
  quantity: number;
  modifiersJson: string;
  note: string | null;
  lineTotal: number;
  prepMinutes?: number;
}

export interface OrderDTO {
  id: string;
  orderNumber: number;
  kotNumber: number;
  source: "QR" | "WALK_IN" | "TAKEAWAY" | "ONLINE" | string;
  status: "NEW" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED" | string;
  tableId: string | null;
  table?: { id: string; code: string; label: string } | null;
  customerId: string | null;
  customer?: { id: string; name: string; phone: string; stamps: number; udhaarDue: number } | null;
  guestName: string | null;
  notes: string | null;
  subtotal: number;
  discountAmt: number;
  taxAmt: number;
  tipAmt: number;
  total: number;
  paymentStatus: "UNPAID" | "PAID" | "UDHAAR" | string;
  paymentMode: string | null;
  cashPaid: number;
  upiPaid: number;
  udhaarAdded: number;
  stampsEarned: number;
  stampRedeemed: boolean;
  queueToken?: number | null;
  queueDate?: string | null;
  utrRef?: string | null;
  queuedAt?: string | null;
  startedAt?: string | null;
  deliveredAt?: string | null;
  paymentVerifiedAt?: string | null;
  queuePosition?: number;
  ordersAhead?: number;
  etaMin?: number;
  etaMax?: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  items: OrderItemDTO[];
}

export interface UdhaarLedgerDTO {
  id: string;
  customerId: string;
  type: "DEBIT" | "PAYMENT" | string;
  amount: number;
  mode: string | null;
  note: string | null;
  orderId: string | null;
  createdAt: string;
}

export interface CustomerDTO {
  id: string;
  name: string;
  phone: string;
  birthday: string | null;
  udhaarDue: number;
  stamps: number;
  totalVisits: number;
  totalSpent: number;
  notes: string | null;
  createdAt: string;
  ledger?: UdhaarLedgerDTO[];
}

export interface WaiterCallDTO {
  id: string;
  tableId: string;
  table: { id: string; code: string; label: string };
  reason: "WATER" | "BILL" | "CUTLERY" | "HELP" | string;
  note: string | null;
  status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED" | string;
  claimedById?: string | null;
  claimedByName?: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface StaffMemberDTO {
  id: string;
  name: string;
  phone: string | null;
  role: "WAITER" | "KITCHEN" | "MANAGER" | string;
  assignedTables: string;
  isActive: boolean;
  createdAt: string;
  activeShift?: { id: string; clockInAt: string } | null;
  hoursToday?: number;
  hours7d?: number;
  callsHandled7d?: number;
  avgAckSeconds?: number | null;
  avgResolveSeconds?: number | null;
}

export interface CashRegisterSessionDTO {
  id: string;
  dateKey: string;
  status: "OPEN" | "CLOSED" | string;
  openingCash: number;
  closingCashActual: number | null;
  expectedCash: number;
  variance: number | null;
  cashSales: number;
  upiSales: number;
  udhaarAdded: number;
  cashExpenses: number;
  totalOrders: number;
  totalRevenue: number;
  totalTax: number;
  totalDiscount: number;
  note: string | null;
  openedAt: string;
  closedAt: string | null;
}

export interface RatingDTO {
  id: string;
  orderId: string | null;
  customerId: string | null;
  tableCode: string | null;
  stars: number;
  comment: string | null;
  createdAt: string;
}

export interface ExpenseDTO {
  id: string;
  category: string;
  description: string;
  amount: number;
  mode: string;
  incurredAt: string;
}

export interface AccountingSummaryDTO {
  range: "today" | "7d" | "30d";
  totalRevenue: number;
  totalOrders: number;
  avgOrderValue: number;
  cashCollected: number;
  upiCollected: number;
  udhaarAdded: number;
  totalExpenses: number;
  netProfit: number;
  avgRating: number;
  ratingCount: number;
  hourlyRevenue: { hour: string; revenue: number; orders: number }[];
  categoryRevenue: { name: string; value: number }[];
  paymentSplit: { name: string; value: number; color: string }[];
  expenses: ExpenseDTO[];
}

export interface DashboardSnapshot {
  settings: SerializedSettings;
  offer: OfferConfigDTO;
  promoOffers: PromoOfferDTO[];
  tables: FloorTableDTO[];
  categories: MenuCategoryDTO[];
  orders: OrderDTO[];
  customers: CustomerDTO[];
  waiterCalls: WaiterCallDTO[];
  staff: StaffMemberDTO[];
  ratings: RatingDTO[];
  accounting: AccountingSummaryDTO;
}
