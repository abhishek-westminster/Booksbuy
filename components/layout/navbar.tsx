"use client"

import Link from "next/link"
import { useUiStore } from "@/stores/use-ui-store"
import { useCartCount } from "@/hooks/use-cart"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Menu, ShoppingCart, Search, BookOpen } from "lucide-react"
import { CartDrawer } from "@/components/cart/cart-drawer"

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/books", label: "Books" },
  { href: "/track-order", label: "Track Order" },
  { href: "/admin", label: "Admin" },
]

export function Navbar() {
  const openCart = useUiStore((s) => s.openCart)
  const mobileMenuOpen = useUiStore((s) => s.mobileMenuOpen)
  const openMobileMenu = useUiStore((s) => s.openMobileMenu)
  const closeMobileMenu = useUiStore((s) => s.closeMobileMenu)
  const cartCount = useCartCount()

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <span className="text-lg font-bold tracking-tight">BooksBuy</span>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Button nativeButton={false} variant="ghost" size="icon" className="hidden sm:flex" render={<Link href="/search" />}>
            <Search className="h-5 w-5" />
            <span className="sr-only">Search</span>
          </Button>
          <Button variant="ghost" size="icon" onClick={openCart} className="relative cursor-pointer">
            <ShoppingCart className="h-5 w-5" />
            {cartCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-1 -right-1 h-4 min-w-4 justify-center rounded-full px-1 text-[10px] leading-none"
              >
                {cartCount}
              </Badge>
            )}
            <span className="sr-only">Cart</span>
          </Button>
          <Sheet open={mobileMenuOpen} onOpenChange={(open) => !open && closeMobileMenu()}>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon" onClick={openMobileMenu} className="md:hidden" />
              }
            >
              <Menu className="h-5 w-5" />
              <span className="sr-only">Menu</span>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-primary" />
                  BooksBuy
                </SheetTitle>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-3 px-4">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={closeMobileMenu}
                    className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  href="/search"
                  onClick={closeMobileMenu}
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Search
                </Link>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <CartDrawer />
    </header>
  )
}
