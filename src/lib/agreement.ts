import { fmtDate } from './utils'

export interface AgreementInput {
  clientName: string
  business: string
  packageName: string
  deliverables: string
  videoCount: number
  totalUsd: number
  depositPct: number
  revisions: number
  deadline: string
  paymentDays: number
  lateFeePct: number
  portfolio: 'yes' | 'after_publish' | 'nda'
  date: string
}

const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} USD`
const enDate = (s: string) => (s ? new Date(`${s}T00:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'to be agreed')

export function buildAgreement(i: AgreementInput): { en: string; vi: string } {
  const deposit = Math.round(i.totalUsd * i.depositPct) / 100
  const balance = i.totalUsd - deposit
  const party = i.business ? `${i.clientName} (${i.business})` : i.clientName
  const portfolioEn = {
    yes: 'Thuy D. may show the finished work in a portfolio and on social channels.',
    after_publish: 'Thuy D. may show the finished work in a portfolio after the Client has published it.',
    nda: 'The work and all footage are confidential. Thuy D. will not show or share them without written permission.',
  }[i.portfolio]
  const portfolioVi = {
    yes: 'Thuy D. được đưa sản phẩm hoàn thiện vào portfolio và mạng xã hội.',
    after_publish: 'Thuy D. được đưa sản phẩm vào portfolio sau khi Khách hàng đã đăng.',
    nda: 'Sản phẩm và toàn bộ footage được bảo mật. Thuy D. không công bố hay chia sẻ nếu chưa có đồng ý bằng văn bản.',
  }[i.portfolio]

  const en = `VIDEO EDITING AGREEMENT
Date: ${enDate(i.date)}

Editor: Thuy D. (@yawn.editor)
Client: ${party}

1. Scope
Package: ${i.packageName}
Number of videos: ${i.videoCount}
Deliverables: ${i.deliverables || 'As discussed'}
Anything outside this scope is quoted separately before work starts.

2. Schedule
Delivery deadline: ${enDate(i.deadline)}
The deadline assumes footage and brand assets arrive on the agreed date. Late footage moves the deadline by the same amount of time.

3. Revisions
${i.revisions} revision round(s) per video are included. One round is a single list of changes sent together. Extra rounds, or changes to the approved direction, are billed separately.

4. Price and payment
Total: ${usd(i.totalUsd)}
Deposit (${i.depositPct}%): ${usd(deposit)}, due before work starts.
Balance: ${usd(balance)}, due within ${i.paymentDays} days of delivery of the final review copy.
Late payment: ${i.lateFeePct}% of the unpaid amount for each week overdue. Work may be paused until payment arrives.

5. Ownership and portfolio
The Client owns the final videos once paid in full. Project files and source files are not included unless listed under Scope.
${portfolioEn}

6. Cancellation
If the Client cancels after work has started, the deposit is not refunded and completed work beyond the deposit is billed.

Editor: ______________________    Date: __________
Thuy D.

Client: ______________________    Date: __________
${i.clientName}`

  const vi = `THỎA THUẬN DỰNG VIDEO
Ngày: ${fmtDate(i.date)}

Bên dựng: Thuy D. (@yawn.editor)
Khách hàng: ${party}

1. Phạm vi
Gói: ${i.packageName}
Số lượng video: ${i.videoCount}
Hạng mục bàn giao: ${i.deliverables || 'Theo trao đổi'}
Việc ngoài phạm vi được báo giá riêng trước khi làm.

2. Tiến độ
Hạn bàn giao: ${i.deadline ? fmtDate(i.deadline) : 'thỏa thuận sau'}
Hạn áp dụng khi footage và brand kit được gửi đúng ngày hẹn. Gửi muộn bao lâu thì hạn lùi bấy lâu.

3. Chỉnh sửa
Bao gồm ${i.revisions} vòng sửa cho mỗi video. Một vòng là một danh sách góp ý gửi cùng lúc. Vòng phát sinh hoặc đổi hướng đã duyệt được tính phí riêng.

4. Giá và thanh toán
Tổng: ${usd(i.totalUsd)}
Cọc (${i.depositPct}%): ${usd(deposit)}, thanh toán trước khi bắt đầu.
Còn lại: ${usd(balance)}, thanh toán trong ${i.paymentDays} ngày kể từ khi nhận bản duyệt cuối.
Chậm thanh toán: ${i.lateFeePct}% số tiền chưa trả cho mỗi tuần quá hạn. Có thể tạm dừng công việc đến khi nhận được tiền.

5. Quyền sở hữu và portfolio
Khách hàng sở hữu video thành phẩm sau khi thanh toán đủ. File dự án và source không bao gồm trừ khi ghi trong Phạm vi.
${portfolioVi}

6. Hủy
Nếu Khách hàng hủy sau khi đã bắt đầu, tiền cọc không hoàn lại và phần việc vượt quá cọc được tính phí.

Bên dựng: ______________________    Ngày: __________
Thuy D.

Khách hàng: ______________________    Ngày: __________
${i.clientName}`
  return { en, vi }
}
