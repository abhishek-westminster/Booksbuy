export const VALLEY_AREAS = [
  "Kathmandu",
  "Lalitpur",
  "Bhaktapur",
  "Kirtipur",
  "Madhyapur Thimi",
  "Budhanilkantha",
] as const

export const DELIVERY_FEE = 100
export const FREE_DELIVERY_THRESHOLD = 2000

export function calculateDeliveryFee(
  deliveryOption: string,
  subtotal: number
): number {
  if (deliveryOption === "PICKUP_LATER") return 0
  if (subtotal >= FREE_DELIVERY_THRESHOLD) return 0
  return DELIVERY_FEE
}

export function calculateEstimatedDelivery(orderDate: Date): Date {
  const date = new Date(orderDate)
  let added = 0
  while (added < 3) {
    date.setDate(date.getDate() + 1)
    const day = date.getDay()
    if (day !== 6) added++
  }
  return date
}
