import type React from 'react'
import { useTranslation } from 'react-i18next'
import { Text } from 'react-native'
import { useIsServiceDown } from '@/hooks/useServiceStatus'
import type { ServiceStatus } from '@/utils/gatus-status'

interface ServiceErrorTextProps {
	service: ServiceStatus
}

/** Inline counterpart to `ErrorView` for cards and sections. */
export default function ServiceErrorText({
	service
}: ServiceErrorTextProps): React.JSX.Element {
	const { t } = useTranslation(['common', 'settings'])
	const isDown = useIsServiceDown(service)

	return (
		<Text className="mt-2.5 text-text text-base font-medium">
			{isDown
				? t('common:error.network.outageDescriptionOne', {
						service: t(`settings:dashboard.serviceStatus.services.${service}`)
					})
				: t('common:error.title')}
		</Text>
	)
}
