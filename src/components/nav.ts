import { Clapperboard, FileSignature, LayoutDashboard, MessagesSquare, Settings, Share2, Users, Wallet } from 'lucide-react'
import type { PageId } from './uiStore'

export const NAV: { id: PageId; label: string; short: string; icon: typeof Users }[] = [
  { id: 'dashboard', label: 'Tổng quan', short: 'Hôm nay', icon: LayoutDashboard },
  { id: 'crm', label: 'CRM & Lịch sử chạm', short: 'CRM', icon: Users },
  { id: 'scripts', label: 'Kịch bản & Proposal', short: 'Kịch bản', icon: MessagesSquare },
  { id: 'social', label: 'Social & Content', short: 'Social', icon: Share2 },
  { id: 'onboarding', label: 'Onboarding & Hợp đồng', short: 'Hợp đồng', icon: FileSignature },
  { id: 'production', label: 'Sản xuất & QA', short: 'Dựng', icon: Clapperboard },
  { id: 'finance', label: 'Báo giá & Hóa đơn', short: 'Tiền', icon: Wallet },
  { id: 'settings', label: 'Tự động hóa & Cài đặt', short: 'Cài đặt', icon: Settings },
]
