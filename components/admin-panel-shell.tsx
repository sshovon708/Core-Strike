"use client";


import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

type AdminRole = "founder" | "admin" | "moderator";

type NavigationItem = {
  label: string;
  href?: string;
  icon: string;
  founderOnly?: boolean;
  adminOnly?: boolean;
  children?: {
    label: string;
    href: string;
    icon: string;
    adminOnly?: boolean;
  }[];
};

type NavigationGroup = {
  label: string;
  items: NavigationItem[];
};

const navigation: NavigationGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        label: "Dashboard",
        href: "/admin",
        icon: "M3 3h7v7H3V3Zm11 0h7v4h-7V3ZM3 14h7v7H3v-7Zm11-3h7v10h-7V11Z",
      },
      {
        label: "Users",
        icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 2a4 4 0 0 0 0-8m-2 12a4 4 0 0 1 4 4",
        children: [
          {
            label: "Overview",
            href: "/admin/users",
            icon: "M3 3h7v7H3V3Zm11 0h7v4h-7V3ZM3 14h7v7H3v-7Zm11-3h7v10h-7V11Z",
          },
          {
            label: "Analytics",
            href: "/admin/users/analytics",
            adminOnly: true,
            icon: "M4 19V5m0 14h16M8 15v-4m4 4V7m4 8V9",
          },
        ],
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        label: "Tournaments",
        icon: "M8 21h8m-4-4v4m-7-16h14l-1 9H8L7 5Zm0 0L5 3m14 2 2-2",
        children: [
          {
            label: "Overview",
            href: "/admin/tournaments",
            icon: "M3 3h7v7H3V3Zm11 0h7v4h-7V3ZM3 14h7v7H3v-7Zm11-3h7v10h-7V11Z",
          },
          {
            label: "Lists",
            href: "/admin/tournament-lists",
            icon: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
          },
          {
            label: "Analytics",
            href: "/admin/tournaments/analytics",
            icon: "M4 19V5m0 14h16M8 15v-4m4 4V7m4 8V9",
          },
        ],
      },
    ],
  },
  {
    label: "Finance",
    items: [
      {
        label: "Wallet requests",
        href: "/admin/wallets",
        adminOnly: true,
        icon: "M3 6.5A2.5 2.5 0 0 1 5.5 4H20v15H5a2 2 0 0 1-2-2V6.5Zm0 1.5h17m-5 5h.01",
      },
      {
        label: "Wallet analytics",
        href: "/admin/wallets/analytics",
        adminOnly: true,
        icon: "M4 19V5m0 14h16M8 15v-4m4 4V7m4 8V9",
      },
    ],
  },
  {
    label: "Platform",
    items: [
      {
        label: "Contact messages",
        href: "/admin/contact-messages",
        founderOnly: true,
        icon: "M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.1-4.1A8.5 8.5 0 1 1 21 11.5Z",
      },
      {
        label: "Homepage slider",
        href: "/admin/homepage/slides",
        founderOnly: true,
        icon: "M3 5.5A2.5 2.5 0 0 1 5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13Zm0 10.5 5-5 4 4 3-3 6 6",
      },
      {
        label: "Featured tournaments",
        href: "/admin/homepage/featured",
        founderOnly: true,
        icon: "M12 3l2.7 5.47 6.03.88-4.36 4.25 1.03 6L12 16.76 6.6 19.6l1.03-6-4.36-4.25 6.03-.88L12 3Z",
      },
    ],
  },
];

export default function AdminPanelShell({
  role,
  children,
}: {
  role: AdminRole;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [expandedNavigationGroup, setExpandedNavigationGroup] = useState(() => {
    if (pathname.startsWith("/admin/users")) return "Users";
    if (
      pathname.startsWith("/admin/tournaments") ||
      pathname === "/admin/tournament-lists"
    ) {
      return "Tournaments";
    }
    return "";
  });

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const toggleSidebar = (event: KeyboardEvent) => {
      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        event.code === "KeyB" &&
        !event.repeat
      ) {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.closest("input, textarea, select, [role='textbox']"))
        ) {
          return;
        }
        event.preventDefault();
        setCollapsed((value) => !value);
      }
    };
    window.addEventListener("keydown", toggleSidebar);
    return () => window.removeEventListener("keydown", toggleSidebar);
  }, []);

  const isActive = (href: string) =>
    pathname === href ||
    (href !== "/admin" &&
      pathname.startsWith(href.endsWith("/") ? href : `${href}/`));

  const visibleItems = navigation.flatMap((group) =>
    group.items.filter(
      (item) =>
        (!item.adminOnly || role !== "moderator") &&
        (!item.founderOnly || role === "founder") &&
        (!item.children ||
          item.children.some((child) => !child.adminOnly || role !== "moderator"))
    )
  );

  const renderNavigation = (inDrawer = false) => (
    <div className="space-y-1">
      {visibleItems.map((item) => {
        const children = item.children?.filter(
          (child) => !child.adminOnly || role !== "moderator"
        );
        if (children) {
          const childActive = children.some((child) => pathname === child.href);
          const groupExpanded = expandedNavigationGroup === item.label;
          const groupId = item.label.toLowerCase().replace(/\s+/g, "-");
          return (
            <div key={item.label} className="admin-nav-group">
              <button
                type="button"
                aria-expanded={groupExpanded}
                aria-controls={
                  inDrawer
                    ? `admin-${groupId}-navigation-mobile`
                    : `admin-${groupId}-navigation`
                }
                title={collapsed && !inDrawer ? item.label : undefined}
                onClick={() =>
                  setExpandedNavigationGroup((expanded) =>
                    expanded === item.label ? "" : item.label
                  )
                }
                className={`admin-nav-parent ${childActive ? "admin-nav-parent-active" : ""}`}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="admin-nav-icon"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={item.icon} />
                </svg>
                <span className="admin-nav-label">{item.label}</span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  className={`admin-nav-toggle-icon ${
                    groupExpanded ? "admin-nav-toggle-icon-open" : ""
                  }`}
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
              <div
                id={
                  inDrawer
                    ? `admin-${groupId}-navigation-mobile`
                    : `admin-${groupId}-navigation`
                }
                className="admin-nav-children"
                hidden={!groupExpanded}
              >
                {children.map((child) => {
                  const active = pathname === child.href;
                  return (
                    <Link
                      key={child.href}
                      href={child.href}
                      aria-current={active ? "page" : undefined}
                      title={collapsed && !inDrawer ? child.label : undefined}
                      onClick={() => {
                        if (inDrawer) setMobileMenuOpen(false);
                      }}
                      className={`admin-nav-item admin-nav-subitem ${
                        active ? "admin-nav-item-active" : ""
                      }`}
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="admin-nav-icon"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d={child.icon} />
                      </svg>
                      <span className="admin-nav-label">{child.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        }

        if (!item.href) return null;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            title={collapsed && !inDrawer ? item.label : undefined}
            onClick={() => {
              if (inDrawer) setMobileMenuOpen(false);
            }}
            className={`admin-nav-item ${active ? "admin-nav-item-active" : ""}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="admin-nav-icon"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={item.icon} />
            </svg>
            <span className="admin-nav-label">{item.label}</span>
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="admin-panel min-h-screen">
      <aside
        data-collapsed={collapsed}
        className={`admin-sidebar fixed bottom-0 left-0 top-[72px] z-40 hidden flex-col border-r xl:flex ${
          collapsed ? "w-[76px]" : "w-[264px]"
        }`}
      >
        <nav aria-label="Admin sections" className="admin-sidebar-scroll flex-1">
          {renderNavigation()}
        </nav>

        <div className="admin-sidebar-footer">
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className="admin-collapse-button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            aria-keyshortcuts="Alt+B"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="admin-collapse-icon"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M9 4v16" />
              <path className="admin-collapse-chevron" d="m15 9-3 3 3 3" />
            </svg>
            <span className="admin-collapse-label">Collapse sidebar</span>
          </button>
        </div>
      </aside>

      <header className="admin-header fixed inset-x-0 top-0 z-30 h-16 sm:h-[72px]">
        <div className="admin-header-inner">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="admin-mobile-menu-button xl:hidden"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="admin-mobile-navigation"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <Link
              href="/admin"
              aria-label="Core Strike Admin overview"
              className="admin-header-logo"
            >
              <img
                src="/core-strike-esports-logo.svg"
                alt="Core Strike Esports"
                width={160}
                height={58}
                className="h-[58px] w-[160px] max-w-none"
                decoding="async"
              />
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="admin-role-badge">
              <span aria-hidden="true" className="admin-role-dot" />
              {role}
            </span>
            <Link href="/" className="admin-site-link">
              <span className="hidden sm:inline">View site</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M7 4H4v12h12v-3M11 4h5v5m0-5-8 8" />
              </svg>
            </Link>
          </div>
        </div>
      </header>

      <div
        className={`fixed inset-0 z-[60] xl:hidden ${
          mobileMenuOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          tabIndex={mobileMenuOpen ? 0 : -1}
          className={`absolute inset-0 h-full w-full bg-black/70 backdrop-blur-sm transition-opacity ${
            mobileMenuOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <aside
          id="admin-mobile-navigation"
          className={`admin-mobile-drawer absolute inset-y-0 left-0 flex w-[min(82%,280px)] flex-col border-r transition-transform duration-300 ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="admin-mobile-brand-row">
            <Link
              href="/admin"
              aria-label="Core Strike Admin overview"
              className="relative h-14 w-44"
              onClick={() => setMobileMenuOpen(false)}
            >
              <img
                src="/core-strike-esports-logo.svg"
                alt="Core Strike Esports"
                width={160}
                height={58}
                className="h-[58px] w-[160px] max-w-none shrink-0"
                decoding="async"
              />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="admin-mobile-menu-button"
              aria-label="Close navigation menu"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <nav aria-label="Admin sections" className="admin-sidebar-scroll flex-1">
            {renderNavigation(true)}
          </nav>
        </aside>
      </div>

      <div
        className={`admin-workspace pt-16 sm:pt-[72px] ${
          collapsed ? "xl:pl-[76px]" : "xl:pl-[264px]"
        }`}
      >
        <main className="admin-page-content">{children}</main>
      </div>
    </div>
  );
}