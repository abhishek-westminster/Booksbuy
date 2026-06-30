"use client"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

export function useAdminBooks() {
  return useQuery({
    queryKey: ["admin", "books"],
    queryFn: async () => {
      const res = await fetch("/api/books?limit=100")
      return res.json()
    },
  })
}

export function useCreateBook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await fetch("/api/admin/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error("Failed to create book")
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "books"] })
      qc.invalidateQueries({ queryKey: ["books"] })
      toast.success("Book created")
    },
  })
}

export function useUpdateBook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string
      data: Record<string, unknown>
    }) => {
      const res = await fetch(`/api/admin/books/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error("Failed to update book")
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "books"] })
      qc.invalidateQueries({ queryKey: ["books"] })
      toast.success("Book updated")
    },
  })
}

export function useDeleteBook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/books/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete book")
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "books"] })
      qc.invalidateQueries({ queryKey: ["books"] })
      toast.success("Book deleted")
    },
  })
}
