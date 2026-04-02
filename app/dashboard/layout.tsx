"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard/briefs", label: "Briefs", icon: "📋" },
  { href: "/dashboard/analytics", label: "Analytics", icon: "📊" },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const eventSourceRef = useRef<EventSource | null>(null);

  // SSE connection for real-time updates
  useEffect(() => {
    const es = new EventSource("/api/sse");
    eventSourceRef.current = es;

    es.addEventListener("brief:new", (e) => {
      const data = JSON.parse(e.data);
      toast.success(`New brief submitted: ${data.title}`, { duration: 5000 });
    });

    es.addEventListener("brief:updated", () => {
      // Trigger refetch on kanban
      window.dispatchEvent(new CustomEvent("veloce:refresh"));
    });

    return () => {
      es.close();
    };
  }, []);

  const user = session?.user as
    | { name?: string; email?: string; role?: string }
    | undefined;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r border-gray-100 flex flex-col fixed h-full">
        <div className="p-5 border-b border-gray-100">
          <h1 className="text-xl font-bold text-indigo-600">Veloce</h1>
          <p className="text-xs text-gray-400 mt-0.5">Project Intake</p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                pathname?.startsWith(item.href)
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-gray-600 hover:bg-gray-50"
              )}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}

          <div className="pt-3 border-t border-gray-100 mt-3">
            <Link
              href="/intake"
              target="_blank"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              <span>🔗</span>
              Intake Form
            </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-gray-100">
          <div className="text-xs text-gray-500 mb-2">
            <p className="font-medium text-gray-700 truncate">{user?.name}</p>
            <p className="truncate">{user?.email}</p>
            <span className="inline-block mt-1 bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded text-xs font-medium">
              {user?.role}
            </span>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="w-full text-xs text-gray-400 hover:text-red-500 transition-colors text-left"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="ml-56 flex-1 p-6">{children}</main>
    </div>
  );
}
