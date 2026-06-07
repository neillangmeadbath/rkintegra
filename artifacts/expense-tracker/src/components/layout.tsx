import { Link, useLocation } from "wouter";
import { useUser, useClerk } from "@clerk/react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { 
  LayoutDashboard, 
  Receipt, 
  FileText, 
  Plane, 
  Calculator, 
  BarChart2, 
  CheckSquare, 
  ShieldCheck, 
  Settings,
  LogOut,
  Menu
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Receipts", href: "/receipts", icon: Receipt },
  { name: "Expense Reports", href: "/expense-reports", icon: FileText },
  { name: "Travel Requests", href: "/travel-requests", icon: Plane },
  { name: "Allowances", href: "/allowances", icon: Calculator },
  { name: "Reports", href: "/reports", icon: BarChart2 },
  { name: "Approvals", href: "/approvals", icon: CheckSquare, roles: ["approver", "management", "administrator"] },
  { name: "Audit Trail", href: "/audit", icon: ShieldCheck, roles: ["auditor", "administrator", "management"] },
  { name: "Admin", href: "/admin", icon: Settings, roles: ["administrator"] },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();
  const { role: userRole } = useCurrentUser();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = navigation.filter(
    (item) => !item.roles || item.roles.includes(userRole)
  );

  const NavLinks = () => (
    <nav className="flex flex-col gap-1 p-4">
      {navItems.map((item) => {
        const isActive = location === item.href || location.startsWith(`${item.href}/`);
        return (
          <Link key={item.name} href={item.href}>
            <span
              className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <item.icon className="h-4 w-4" />
              {item.name}
            </span>
          </Link>
        );
      })}
    </nav>
  );

  const UserMenu = () => (
    <div className="mt-auto p-4 border-t border-slate-200">
      <div className="flex items-center gap-3 mb-4 px-3">
        <Avatar className="h-9 w-9 bg-primary/10">
          <AvatarFallback className="text-primary font-semibold">
            {user?.firstName?.charAt(0) || ""}{user?.lastName?.charAt(0) || ""}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-900 truncate">
            {user?.firstName} {user?.lastName}
          </p>
          <p className="text-xs text-slate-500 truncate">{user?.emailAddresses[0]?.emailAddress}</p>
        </div>
      </div>
      <Button 
        variant="ghost" 
        className="w-full justify-start text-slate-600 hover:text-slate-900 hover:bg-slate-100" 
        onClick={() => signOut()}
      >
        <LogOut className="mr-2 h-4 w-4" />
        Sign out
      </Button>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-16 flex items-center px-6 border-b border-slate-200">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="BSH" className="h-8" />
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavLinks />
        </div>
        <UserMenu />
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 z-50">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="BSH" className="h-7" />
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="text-slate-600">
              <Menu className="h-6 w-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0 flex flex-col bg-white">
            <div className="h-16 flex items-center px-6 border-b border-slate-200">
              <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="BSH" className="h-8" />
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavLinks />
            </div>
            <UserMenu />
          </SheetContent>
        </Sheet>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 pt-16 md:pt-0">
        {children}
      </main>
    </div>
  );
}
