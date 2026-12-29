import type { Delivery } from '../lib/webhooks'
import { CopyButton, Modal } from './ui'

export function PayloadModal({ result, onClose }: { result: Delivery; onClose: () => void }) {
  return (
    <Modal title={`Webhook ${result.event}`} onClose={onClose} wide footer={<CopyButton text={result.payload} label="Copy JSON" variant="primary" />}>
      <p className={`mb-2 text-[13px] ${result.ok ? 'text-good' : 'text-warn'}`}>
        {result.url ? `${result.message} → ${result.url}` : 'Chưa cấu hình endpoint. Đây là JSON sẽ được POST khi bạn điền URL trong Cài đặt.'}
      </p>
      <pre className="num overflow-x-auto rounded-md border border-line bg-bg p-3 text-xs">{result.payload}</pre>
    </Modal>
  )
}
