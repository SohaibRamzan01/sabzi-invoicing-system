import { Segmented } from '@/components/ui'
import { useI18n } from '@/i18n'

export function LanguageChoice({ value, onChange }) {
  const { t } = useI18n()
  return <Segmented label={t('common.language')} value={value} onChange={onChange} options={[
    { value: 'ur', label: t('salesman.urdu'), lang: 'ur' },
    { value: 'en', label: t('salesman.english'), lang: 'en' },
  ]} />
}
