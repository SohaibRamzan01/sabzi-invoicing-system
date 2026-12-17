import { Leaf, ReceiptText, Settings, Users } from 'lucide-react'
import { useI18n } from '@/i18n'
import { Panel, Row } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'

const links = [['invoices', '/invoices', ReceiptText], ['salesmen', '/salesmen', Users], ['sabzi', '/sabzi', Leaf], ['settings', '/settings', Settings]]

export default function More() {
  const { t } = useI18n()
  return <div className="grid gap-4 lg:hidden"><PageHeader title={t('admin.more')} /><Panel>{links.map(([key, path, Icon]) => <Row key={key} to={path} start={<Icon aria-hidden className="size-5.5 text-brand" />} title={t(`admin.${key}`)} />)}</Panel></div>
}
