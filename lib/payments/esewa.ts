const ESEWA_BASE_URL = process.env.ESEWA_BASE_URL || "https://esewa.com.np"
const ESEWA_MERCHANT_CODE = process.env.ESEWA_MERCHANT_CODE

export function buildEsewaPaymentUrl(params: {
  amount: number
  orderId: string
  successUrl: string
  failureUrl: string
}) {
  if (!ESEWA_MERCHANT_CODE) throw new Error("ESEWA_MERCHANT_CODE not configured")

  const params_ = new URLSearchParams({
    amt: String(params.amount),
    psc: "0",
    pdc: "0",
    txAmt: "0",
    pid: params.orderId,
    scd: ESEWA_MERCHANT_CODE,
    su: params.successUrl,
    fu: params.failureUrl,
  })

  return `${ESEWA_BASE_URL}/epay/main?${params_.toString()}`
}

export async function verifyEsewaPayment(params: {
  productId: string
  totalAmount: number
  transactionCode: string
}) {
  if (!ESEWA_MERCHANT_CODE) throw new Error("ESEWA_MERCHANT_CODE not configured")

  const url = `${ESEWA_BASE_URL}/epay/transrec/status?product_code=${ESEWA_MERCHANT_CODE}&total_amount=${params.totalAmount}&transaction_code=${params.transactionCode}`
  const res = await fetch(url)

  if (!res.ok) throw new Error("eSewa verification failed")
  const text = await res.text()
  return text.includes("success")
}
