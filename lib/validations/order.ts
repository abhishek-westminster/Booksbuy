import { z } from "zod"

export const orderSchema = z.object({
  customerName: z.string().min(2, "Enter your full name"),
  phone: z.string().regex(/^9[6-8]\d{8}$/, "Enter a valid Nepal mobile number (e.g. 9801234567)"),
  address: z.string().min(5, "Enter your full delivery address"),
  cityArea: z.enum(["Kathmandu", "Lalitpur", "Bhaktapur", "Kirtipur", "Madhyapur Thimi", "Budhanilkantha"]),
  deliveryOption: z.enum(["KATHMANDU_VALLEY", "PICKUP_LATER"]),
  paymentOption: z.enum(["ESEWA", "KHALTI", "BANK_TRANSFER", "COD"]),
})

export type OrderInput = z.infer<typeof orderSchema>

export const reviewSchema = z.object({
  bookId: z.string().min(1),
  rating: z.number().min(0.5).max(5).multipleOf(0.5),
  text: z.string().optional(),
})

export type ReviewInput = z.infer<typeof reviewSchema>
