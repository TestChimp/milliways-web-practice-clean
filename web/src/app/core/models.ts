export interface DemoUser {
  id: number;
  email: string;
}

export interface AuthSession {
  user: DemoUser;
  token: string;
}

export interface MenuItemDto {
  id: number;
  name: string;
  description: string;
  priceCents: number;
  color?: string;
  imageName?: string;
}

export interface MenuItem {
  id: number;
  section?: string;
  name: string;
  description: string;
  price: number;
  color?: string;
  imageName?: string;
}

export function menuItemFromDto(dto: MenuItemDto, section?: string): MenuItem {
  return {
    id: dto.id,
    section,
    name: dto.name,
    description: dto.description,
    price: dto.priceCents / 100,
    color: dto.color,
    imageName: dto.imageName,
  };
}

export interface MenuSection {
  title: string;
  items: MenuItem[];
}

export type SpiceLevel = 'MILD' | 'MEDIUM' | 'HOT' | 'SUPERNOVA';
export type DeliveryMethod = 'STANDARD' | 'EXPRESS' | 'TELEPORT' | 'PICKUP';
export type Planet = 'EARTH' | 'MAGRATHEA' | 'BETELGEUSE_V' | 'SANTRAGINUS_V' | 'KRIKKIT';
export type PaymentMethod = 'CARD' | 'BABEL_FISH_CREDITS' | 'GALACTIC_EXPRESS' | 'CASH_ON_DELIVERY';

export const SPICE_LEVELS: SpiceLevel[] = ['MILD', 'MEDIUM', 'HOT', 'SUPERNOVA'];
export const DELIVERY_METHODS: { value: DeliveryMethod; label: string }[] = [
  { value: 'STANDARD', label: 'Standard (45 min)' },
  { value: 'EXPRESS', label: 'Express (20 min, +₭8)' },
  { value: 'TELEPORT', label: 'Teleport (instant, +₭15)' },
  { value: 'PICKUP', label: 'Pick up at the restaurant' },
];
export const PLANETS: { value: Planet; label: string }[] = [
  { value: 'EARTH', label: 'Earth' },
  { value: 'MAGRATHEA', label: 'Magrathea' },
  { value: 'BETELGEUSE_V', label: 'Betelgeuse V' },
  { value: 'SANTRAGINUS_V', label: 'Santraginus V' },
  { value: 'KRIKKIT', label: 'Krikkit' },
];
export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'CARD', label: 'Card' },
  { value: 'BABEL_FISH_CREDITS', label: 'Babel Fish credits (5% off)' },
  { value: 'GALACTIC_EXPRESS', label: 'Galactic Express' },
  { value: 'CASH_ON_DELIVERY', label: 'Cash on delivery' },
];
export const TIP_PERCENTS = [0, 10, 15, 20];

export interface CartLine {
  id: string;
  menuItem: MenuItem;
  quantity: number;
  spiceLevel?: SpiceLevel;
}

export interface CheckoutOptions {
  deliveryMethod: DeliveryMethod;
  planet: Planet;
  address: string;
  instructions: string;
  paymentMethod: PaymentMethod;
  tipPercent: number;
  couponCode: string;
  /** A saved address to deliver to, or null to use the typed one. */
  addressId: number | null;
  /** ISO time to deliver at, or empty for as soon as possible. */
  scheduledFor: string;
}

export interface CreateOrderItem {
  menuItemId: number;
  quantity: number;
  spiceLevel?: SpiceLevel;
}

export interface CreateOrderRequest {
  items: CreateOrderItem[];
  delivery: { method: DeliveryMethod; planet: Planet; address?: string; instructions?: string };
  payment: { method: PaymentMethod; tipPercent: number };
  couponCode?: string;
  addressId?: number;
  scheduledFor?: string;
}

export interface BackendOrder {
  id: number;
  status: string;
  totalCents: number;
  breakdown?: { subtotalCents: number; deliveryFeeCents: number; discountCents: number; tipCents: number };
  delivery?: { method: DeliveryMethod; planet: Planet; address?: string; estimatedMinutes: number };
  payment?: { method: PaymentMethod; tipPercent: number };
  couponCode?: string | null;
  scheduledFor?: string | null;
  cancelledAt?: string | null;
  refundedCents?: number;
  refundableUntil?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface BackendOrderStatus {
  id: number;
  status: string;
  deliveryMethod?: DeliveryMethod;
  estimatedMinutes?: number;
  updatedAt: string;
}

export type OrderStatusFilter = '' | 'received' | 'delivered' | 'cancelled';
export const ORDER_STATUS_FILTERS: { value: OrderStatusFilter; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'received', label: 'Received' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export type RefundReason = 'LATE' | 'WRONG_ITEM' | 'MISSING_ITEM' | 'COLD_FOOD';
export const REFUND_REASONS: { value: RefundReason; label: string }[] = [
  { value: 'LATE', label: 'It arrived late' },
  { value: 'WRONG_ITEM', label: 'Wrong item' },
  { value: 'MISSING_ITEM', label: 'Something was missing' },
  { value: 'COLD_FOOD', label: 'The food was cold' },
];

export interface SavedAddress {
  id: number;
  label: string;
  line: string;
  planet: Planet;
  isDefault: boolean;
}

export type NewAddress = Pick<SavedAddress, 'label' | 'line' | 'planet'>;

/** The server enforces the cancellation window; this only decides whether to offer the button. */
export function canCancel(order: BackendOrder, now = Date.now()): boolean {
  if (order.refundedCents || (order.status !== 'received' && order.status !== 'preparing')) return false;
  if (order.scheduledFor) return now < new Date(order.scheduledFor).getTime() - 30 * 60_000;
  return order.delivery?.method !== 'TELEPORT' && now < new Date(order.createdAt).getTime() + 10 * 60_000;
}

export function canRefund(order: BackendOrder, now = Date.now()): boolean {
  if (order.status === 'cancelled' || order.refundedCents) return false;
  return !!order.refundableUntil && now < new Date(order.refundableUntil).getTime();
}

/** Delivery slots on the hour, at least 75 minutes away, while the kitchen is open (11:00 to 23:00 UTC). */
export function buildScheduleSlots(now: Date, count = 8): { value: string; label: string }[] {
  const slots: { value: string; label: string }[] = [];
  const slot = new Date(now.getTime() + 75 * 60_000);
  slot.setUTCMinutes(60, 0, 0);
  while (slots.length < count) {
    if (slot.getUTCHours() >= 11 && slot.getUTCHours() < 23) {
      slots.push({
        value: slot.toISOString(),
        label: slot.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
      });
    }
    slot.setUTCHours(slot.getUTCHours() + 1);
  }
  return slots;
}
