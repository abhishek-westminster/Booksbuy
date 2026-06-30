const KHALTI_BASE_URL = process.env.KHALTI_BASE_URL || "https://a.khalti.com/api/v2"
const KHALTI_SECRET = process.env.KHALTI_SECRET_KEY

export async function initiateKhaltiPayment(params: {
  amount: number
  orderId: string
  orderName: string
  customerName: string
  customerPhone: string
  returnUrl: string
}) {
  if (!KHALTI_SECRET) throw new Error("KHALTI_SECRET_KEY not configured")

  const res = await fetch(`${KHALTI_BASE_URL}/epayment/initiate/`, {
    method: "POST",
    headers: {
      Authorization: `Key ${KHALTI_SECRET}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      return_url: params.returnUrl,
      website_url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
      amount: params.amount * 100,
      purchase_order_id: params.orderId,
      purchase_order_name: params.orderName,
      customer_info: {
        name: params.customerName,
        phone: params.customerPhone,
      },
    }),
  })

  if (!res.ok) throw new Error("Khalti initiate failed")
  return res.json()
}

export async function verifyKhaltiPayment(pidx: string) {
  if (!KHALTI_SECRET) throw new Error("KHALTI_SECRET_KEY not configured")

  const res = await fetch(`${KHALTI_BASE_URL}/epayment/lookup/`, {
    method: "POST",
    headers: {
      Authorization: `Key ${KHALTI_SECRET}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ pidx }),
  })

  if (!res.ok) throw new Error("Khalti verification failed")
  return res.json()
}
