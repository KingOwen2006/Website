export const orderStatuses = ['placed', 'dispatched', 'out_for_delivery', 'delivered'] as const
export type OrderStatus = typeof orderStatuses[number]
export const statusLabels: Record<OrderStatus, string> = {
  placed: 'Order placed', dispatched: 'Dispatched', out_for_delivery: 'Out for delivery', delivered: 'Delivered',
}
export type EmailKind = OrderStatus | 'feedback'
export type Order = {
  id: string; reference: string; created: number; total: number; currency: string;
  customer: string; email: string; address: string[];
  items: {name: string; quantity: number}[]; status: OrderStatus;
  trackingUrl: string; deliveredAt: number | null;
  emails: {kind: EmailKind; state: string; due: number; sent: number | null}[];
}
export type MailSettings = {user: string; connected: boolean; enabled: boolean}
export type OrdersResponse = {orders: Order[]; mail: MailSettings; syncedAt: number | null}
