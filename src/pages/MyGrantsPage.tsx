import {useState} from 'react'
import {GrantApplicationsList} from '@/components/grants/GrantApplicationsList'
import {useAppContext} from '@/core/context'
import useFetchAssignedGrantApplicationsQuery from '@/core/hooks/grant/useFetchAssignedGrantApplicationsQuery'

function resolveTotalPages(
	itemCount: number,
	currentPage: number,
	pageSize: number,
) {
	if (itemCount === 0) {
		return Math.max(currentPage, 1)
	}

	if (itemCount < pageSize) {
		return currentPage
	}

	return currentPage + 1
}

export function MyGrantsPage() {
	const {accountInfo} = useAppContext()
	const [currentPage, setCurrentPage] = useState(1)
	const [pageSize, setPageSize] = useState(10)

	const {
		data: grantApplications = [],
		isLoading,
		isFetching,
		isError,
		refetch,
	} = useFetchAssignedGrantApplicationsQuery({
		currentPage,
		pageSize,
	})

	return (
		<GrantApplicationsList
			title='My Grants'
			description={`Grants applications assigned to${
				accountInfo?.firstName ? ` ${accountInfo.firstName}` : ' you'
			}.`}
			grantApplications={grantApplications}
			isLoading={isLoading}
			isFetching={isFetching}
			isError={isError}
			onRefresh={() => {
				void refetch()
			}}
			emptyMessage='No grants assigned to you yet.'
			errorMessage='Could not load your grant applications.'
			showAddGrant
			currentPage={currentPage}
			pageSize={pageSize}
			totalPages={resolveTotalPages(
				grantApplications.length,
				currentPage,
				pageSize,
			)}
			onPageChange={setCurrentPage}
			onPageSizeChange={(nextPageSize) => {
				setPageSize(nextPageSize)
				setCurrentPage(1)
			}}
		/>
	)
}
