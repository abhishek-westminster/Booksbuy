import Link from "next/link"
import { notFound } from "next/navigation"
import { CreditCard, Clock, CheckCircle2, Building2, Truck, AlertCircle } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { formatNpr } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { KhaltiPayButton, EsewaPayButton } from "./pay-buttons"

const STORE_BANK_NAME = process.env.STORE_BANK_NAME
const STORE_BANK_ACCOUNT_NAME = process.env.STORE_BANK_ACCOUNT_NAME
const STORE_BANK_ACCOUNT_NUMBER = process.env.STORE_BANK_ACCOUNT_NUMBER
const STORE_BANK_BRANCH = process.env.STORE_BANK_BRANCH
const bankDetailsConfigured = Boolean(
  STORE_BANK_NAME && STORE_BANK_ACCOUNT_NAME && STORE_BANK_ACCOUNT_NUMBER && STORE_BANK_BRANCH
)

export default async function PayRetryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true },
  })

  if (!order) notFound()

  const isPaid = order.paymentStatus === "PAID"

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 md:px-6 md:py-12">
      <div className="rounded-xl border border-border bg-card p-6 shadow-card">
        <div className="flex items-center gap-3">
          {isPaid ? (
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
          ) : (
            <Clock className="h-8 w-8 text-amber-500" />
          )}
          <div>
            <h1 className="text-xl font-semibold">
              {isPaid ? "Payment Complete" : "Payment Pending"}
            </h1>
            <p className="text-sm text-muted-foreground">Order #{order.id.slice(0, 8)}</p>
          </div>
        </div>

        <div className="mt-6 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Amount</span>
            <span className="font-medium">{formatNpr(order.total)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Payment Method</span>
            <span className="font-medium">{order.paymentOption}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Status</span>
            <span className={isPaid ? "font-medium text-emerald-600" : "font-medium text-amber-600"}>
              {order.paymentStatus}
            </span>
          </div>
        </div>

        <Separator className="my-6" />

        {isPaid ? (
          <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            <p className="font-medium">Your payment has been received.</p>
            <p className="mt-1 text-emerald-700">You can track your order status anytime.</p>
          </div>
        ) : order.paymentOption === "KHALTI" ? (
          <KhaltiSection orderId={order.id} />
        ) : order.paymentOption === "ESEWA" ? (
          <EsewaSection orderId={order.id} />
        ) : order.paymentOption === "BANK_TRANSFER" ? (
          <BankTransferSection />
        ) : order.paymentOption === "COD" ? (
          <CodSection />
        ) : (
          <div className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">
            Unknown payment method.
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <Button nativeButton={false} render={<Link href={`/orders/${order.id}`} />}>View Order</Button>
          <Button nativeButton={false} variant="outline" render={<Link href="/books" />}>Continue Shopping</Button>
        </div>
      </div>
    </div>
  )
}

function KhaltiSection({ orderId }: { orderId: string }) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <CreditCard className="h-4 w-4" /> Pay with Khalti
        </p>
        <p className="mt-1">
          You will be redirected to Khalti to complete your payment securely.
        </p>
      </div>
      <KhaltiPayButton orderId={orderId} />
    </div>
  )
}

function EsewaSection({ orderId }: { orderId: string }) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <CreditCard className="h-4 w-4" /> Pay with eSewa
        </p>
        <p className="mt-1">
          You will be redirected to eSewa to complete your payment securely.
        </p>
      </div>
      <EsewaPayButton orderId={orderId} />
    </div>
  )
}

function BankTransferSection() {
  if (!bankDetailsConfigured) {
    return (
      <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
        <p className="flex items-center gap-2 font-medium">
          <AlertCircle className="h-4 w-4" /> Bank details unavailable
        </p>
        <p className="mt-1 text-amber-700">
          Store bank account details have not been configured yet. Please contact us to complete your payment.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-muted p-4 text-sm">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <Building2 className="h-4 w-4" /> Bank Transfer Details
        </p>
        <p className="mt-1 text-muted-foreground">
          Transfer the total amount to the account below, then share your transaction receipt with us to confirm your order.
        </p>
      </div>
      <div className="rounded-lg border border-border p-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Bank</span>
          <span className="font-medium">{STORE_BANK_NAME}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Account Name</span>
          <span className="font-medium">{STORE_BANK_ACCOUNT_NAME}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Account Number</span>
          <span className="font-medium font-mono">{STORE_BANK_ACCOUNT_NUMBER}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Branch</span>
          <span className="font-medium">{STORE_BANK_BRANCH}</span>
        </div>
      </div>
    </div>
  )
}

function CodSection() {
  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
        <p className="flex items-center gap-2 font-medium">
          <Truck className="h-4 w-4" /> No payment needed — pay on delivery
        </p>
        <p className="mt-1 text-emerald-700">
          Keep the cash ready and pay when your books arrive.
        </p>
      </div>
    </div>
  )
}
