import { NotificationBell } from '@/features/notifications/NotificationBell';
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { ThemeToggle } from "@/components/shared/ThemeToggle"
import { useLocation } from "react-router-dom"

export function SiteHeader() {
  const location = useLocation();

  const isAdminUsersPage = location.pathname.includes('/admin/user') || location.pathname.includes('/admin/users');

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear px-4 justify-between bg-card/85 backdrop-blur-md sticky top-0 z-10 shadow-xs">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="-ml-1 cursor-pointer max-md:size-11" />
        <Separator
          orientation="vertical"
          className="mx-2 h-4"
        />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/admin">Admin</BreadcrumbLink>
            </BreadcrumbItem>
            {location.pathname === "/admin/plan-requests" && <>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>Yêu cầu nâng gói</BreadcrumbPage></BreadcrumbItem>
            </>}
            {isAdminUsersPage && (
              <>
                <BreadcrumbSeparator className="max-sm:hidden" />
                <BreadcrumbItem>
                  <BreadcrumbPage className="max-sm:hidden">Thành viên</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex items-center gap-3 max-md:[&_button]:size-11">
        <NotificationBell />
        <ThemeToggle />
      </div>
    </header>
  )
}
