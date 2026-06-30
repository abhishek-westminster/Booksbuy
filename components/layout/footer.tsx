import Link from "next/link"

const footerLinks = [
  { href: "/books", label: "Browse Books" },
  { href: "/track-order", label: "Track Order" },
  { href: "/my-orders", label: "My Orders" },
  { href: "/returns", label: "Returns Policy" },
]

export function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:justify-between">
          <div className="max-w-xs">
            <p className="text-lg font-bold tracking-tight">BooksBuy</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Affordable second-hand Grade 11 &amp; 12 books for students in Nepal. Delivery in Kathmandu Valley.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium">Quick Links</p>
            {footerLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-8 border-t border-border pt-6">
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} BooksBuy. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
