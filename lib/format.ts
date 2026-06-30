export function formatNpr(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN")}`
}
