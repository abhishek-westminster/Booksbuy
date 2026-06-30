"use client"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

export function useAdminReviews(hidden?: boolean) {
  return useQuery({
    queryKey: ["admin", "reviews", hidden],
    queryFn: async () => {
      const params =
        hidden === undefined ? "" : `?hidden=${hidden}`
      const res = await fetch(`/api/admin/reviews${params}`)
      if (!res.ok) throw new Error("Failed to load reviews")
      return res.json()
    },
  })
}

export function useToggleReviewHidden() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, hidden }: { id: string; hidden: boolean }) => {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden }),
      })
      if (!res.ok) throw new Error("Failed to update review")
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "reviews"] })
      toast.success("Review updated")
    },
    onError: (error: Error) => toast.error(error.message),
  })
}

export function useDeleteReview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/reviews/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete review")
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "reviews"] })
      toast.success("Review deleted")
    },
    onError: (error: Error) => toast.error(error.message),
  })
}
