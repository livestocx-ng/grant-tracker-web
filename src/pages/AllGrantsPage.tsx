import {useState} from 'react'
import {GrantApplicationsList} from '@/components/grants/GrantApplicationsList'
import {useAppContext} from '@/core/context'
import useFetchGrantApplicationsQuery from '@/core/hooks/grant/useFetchGrantApplicationsQuery'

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

export function AllGrantsPage() {
	const {grantApplications} = useAppContext()
	const [currentPage, setCurrentPage] = useState(1)
	const [pageSize, setPageSize] = useState(10)

	const {isLoading, isFetching, isError, refetch} =
		useFetchGrantApplicationsQuery({
			currentPage,
			pageSize,
		})

	return (
		<GrantApplicationsList
			title='All Grants'
			description='Browse every grant application tracked across Afritint.'
			grantApplications={grantApplications}
			isLoading={isLoading}
			isFetching={isFetching}
			isError={isError}
			onRefresh={() => {
				void refetch()
			}}
			emptyMessage='No grant applications found yet.'
			errorMessage='Could not load grant applications.'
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
