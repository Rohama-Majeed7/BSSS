import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Banknote,
  Bell,
  Calendar,
  CalendarCheck,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Contact,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  History,
  Info,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  MoreVertical,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings,
  Share,
  ShieldCheck,
  Smartphone,
  SquarePlus,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";

export type IconName =
  | "dashboard"
  | "students"
  | "attendance"
  | "fees"
  | "results"
  | "idcard"
  | "cert"
  | "staff"
  | "excel"
  | "payroll"
  | "settings"
  | "search"
  | "edit"
  | "trash"
  | "plus"
  | "save"
  | "print"
  | "download"
  | "upload"
  | "eye"
  | "eye-off"
  | "history"
  | "alert"
  | "warning"
  | "info"
  | "check"
  | "check-circle"
  | "more-vertical"
  | "whatsapp"
  | "camera"
  | "device"
  | "refresh"
  | "bell"
  | "calendar"
  | "arrow-right"
  | "menu"
  | "logout"
  | "close"
  | "loader"
  | "share"
  | "plus-square"
  | "layers"
  | "shield";

interface IconProps {
  name: IconName | (string & {});
  className?: string;
  strokeWidth?: number;
}

const iconMap: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  students: GraduationCap,
  attendance: CalendarCheck,
  fees: Wallet,
  results: ClipboardList,
  idcard: Contact,
  cert: FileCheck2,
  staff: Users,
  excel: FileSpreadsheet,
  payroll: Banknote,
  settings: Settings,
  search: Search,
  edit: Pencil,
  trash: Trash2,
  plus: Plus,
  save: Save,
  print: Printer,
  download: Download,
  upload: Upload,
  eye: Eye,
  "eye-off": EyeOff,
  history: History,
  alert: AlertCircle,
  warning: AlertTriangle,
  info: Info,
  check: Check,
  "check-circle": CheckCircle2,
  "more-vertical": MoreVertical,
  whatsapp: MessageCircle,
  camera: Camera,
  device: Smartphone,
  refresh: RefreshCw,
  bell: Bell,
  calendar: Calendar,
  "arrow-right": ArrowRight,
  menu: Menu,
  logout: LogOut,
  close: X,
  loader: Loader2,
  share: Share,
  "plus-square": SquarePlus,
  layers: Layers,
  shield: ShieldCheck,
};

export const Icon: React.FC<IconProps> = ({
  name,
  className = "w-4 h-4",
  strokeWidth = 1.85,
}) => {
  const LucideComponent = iconMap[name] || LayoutDashboard;
  return (
    <LucideComponent
      className={`flex-shrink-0 ${className}`}
      strokeWidth={strokeWidth}
      aria-hidden="true"
    />
  );
};

export default Icon;
