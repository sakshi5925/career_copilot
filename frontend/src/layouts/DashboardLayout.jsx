import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/authHooks";
import { showToast } from "../utils/toast";

import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useTheme } from "next-themes";
import {
  Bookmark,
  BriefcaseBusiness,
  ChevronDown,
  ClipboardList,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Monitor,
  Moon,
  Sparkles,
  Sun,
  UsersRound,
} from "lucide-react";

const candidateNavigation = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "My Resumes", url: "/resumes", icon: FileText },
  { title: "Discover Jobs", url: "/jobs", icon: BriefcaseBusiness },
  { title: "Job Matching", url: "/matching", icon: GitCompareArrows },
  { title: "Saved Jobs", url: "/saved-jobs", icon: Bookmark },
  { title: "Applications", url: "/applications", icon: ClipboardList },
  { title: "AI Career Chat", url: "/conversations", icon: MessageSquare },
];

const recruiterNavigation = [
  { title: "Dashboard", url: "/recruiter/dashboard", icon: LayoutDashboard },
  { title: "Manage Jobs", url: "/recruiter/jobs", icon: BriefcaseBusiness },
  { title: "Applicants", url: "/recruiter/applicants", icon: UsersRound },
];

const themeOptions = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function ThemeSelector() {
  const { theme = "system", setTheme } = useTheme();
  const selectedTheme =
    themeOptions.find((option) => option.value === theme) ?? themeOptions[2];
  const SelectedThemeIcon = selectedTheme.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label={`Theme: ${selectedTheme.label}`}
          >
            <SelectedThemeIcon aria-hidden="true" />
            <span>{selectedTheme.label}</span>
            <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="min-w-36">
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          {themeOptions.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SidebarNavigation({ navigation, pathname }) {
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Workspace</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {navigation.map((item) => (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton
                render={<NavLink to={item.url} />}
                isActive={
                  pathname === item.url ||
                  pathname.startsWith(`${item.url}/`)
                }
                tooltip={item.title}
                size="lg"
                onClick={() => {
                  if (isMobile) {
                    setOpenMobile(false);
                  }
                }}
              >
                <item.icon aria-hidden="true" />
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export default function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, user } = useAuth();
  const role = user?.role;
  const roleLabel =
    role === "recruiter" ? "Recruiter" : role === "candidate" ? "Candidate" : "User";
  const navigation =
    role === "recruiter"
      ? recruiterNavigation
      : role === "candidate"
        ? candidateNavigation
        : [];
  const currentPage = navigation.find(
    (item) =>
      location.pathname === item.url ||
      location.pathname.startsWith(`${item.url}/`)
  );
  const displayName = user?.name || user?.email || roleLabel;
  const avatarInitials =
    displayName
      .split("@")[0]
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || roleLabel[0];

  function handleLogout() {
    logout();
    showToast.success("Logged out successfully");
    navigate("/login", { replace: true });
  }

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="gap-3 border-b border-sidebar-border px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles aria-hidden="true" className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight">
                Career Copilot
              </p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                Your AI career assistant
              </p>
            </div>
          </div>
          <span className="w-fit rounded-md bg-sidebar-accent px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-sidebar-accent-foreground">
            {roleLabel} workspace
          </span>
        </SidebarHeader>

        <SidebarContent className="px-2 py-3">
          <SidebarNavigation
            navigation={navigation}
            pathname={location.pathname}
          />
        </SidebarContent>

        <div className="mt-auto border-t border-sidebar-border p-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                onClick={handleLogout}
                tooltip="Log out"
              >
                <LogOut aria-hidden="true" />
                <span>Log out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </div>
      </Sidebar>

      <SidebarInset>
        <header className="sticky top-0 z-10 flex min-h-16 items-center gap-3 border-b border-border bg-background/95 px-3 backdrop-blur-sm sm:px-5">
          <SidebarTrigger
            className="shrink-0"
            aria-label="Toggle navigation sidebar"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-muted-foreground">
              {roleLabel} workspace
            </p>
            <p className="truncate text-sm font-semibold tracking-tight sm:text-base">
              {currentPage?.title || "Career Copilot"}
            </p>
          </div>
          <ThemeSelector />
          <div className="flex min-w-0 items-center gap-2 pl-1">
            <Avatar aria-label={displayName}>
              <AvatarFallback>{avatarInitials}</AvatarFallback>
            </Avatar>
            <span className="hidden max-w-36 truncate text-sm font-medium sm:block">
              {displayName}
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1 bg-background p-4 md:p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
