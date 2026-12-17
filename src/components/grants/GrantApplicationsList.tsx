import {useMemo, useRef, useState} from 'react';
import {
	ActionIcon,
	Anchor,
	Badge,
	Button,
	Center,
	Chip,
	Divider,
	Group,
	Loader,
	Modal,
	Pagination,
	Paper,
	Pill,
	Select,
	Stack,
	Table,
	Text,
	TextInput,
	Title,
	Tooltip,
} from '@mantine/core';
import {
	IconAlertTriangle,
	IconCalendarCheck,
	IconCalendarEvent,
	IconCalendarMonth,
	IconCalendarOff,
	IconCalendarWeek,
	IconCheck,
	IconExternalLink,
	IconPencil,
	IconPlus,
	IconTrash,
	IconUsers,
} from '@tabler/icons-react';
import type {GrantApplicationInfo} from '@/core/sdk/grant-tracker';
import {AddGrantApplicationModal} from '@/components/grants/AddGrantApplicationModal';
import {GrantApplicationAssigneesModal} from '@/components/grants/GrantApplicationAssigneesModal';
import {GrantApplicationDetailsModal} from '@/components/grants/GrantApplicationDetailsModal';
import {UpdateGrantApplicationModal} from '@/components/grants/UpdateGrantApplicationModal';
import {UpdateGrantApplicationStatusModal} from '@/components/grants/UpdateGrantApplicationStatusModal';
import useDeleteGrantApplicationMutation from '@/core/hooks/grant/useDeleteGrantApplicationMutation';
import useUpdateGrantApplicationNameMutation from '@/core/hooks/grant/useUpdateGrantApplicationNameMutation';
import {
	formatStatusLabel,
	GRANT_STATUS_OPTIONS,
	statusBadgeColor,
} from '@/core/utils/grant-status';

type StatusFilter = 'all' | (typeof GRANT_STATUS_OPTIONS)[number]['value'];
type DeadlineFilter =
	| 'all'
	| 'upcoming'
	| 'overdue'
	| 'this-week'
	| 'this-month'
	| 'none';

const DEADLINE_FILTERS: {
	value: DeadlineFilter;
	label: string;
	color: string;
	icon: typeof IconCalendarEvent;
}[] = [
	{
		value: 'all',
		label: 'All deadlines',
		color: 'gray',
		icon: IconCalendarEvent,
	},
	{
		value: 'upcoming',
		label: 'Upcoming',
		color: 'teal',
		icon: IconCalendarCheck,
	},
	{
		value: 'overdue',
		label: 'Overdue',
		color: 'red',
		icon: IconAlertTriangle,
	},
	{
		value: 'this-week',
		label: 'Due this week',
		color: 'blue',
		icon: IconCalendarWeek,
	},
	{
		value: 'this-month',
		label: 'Due this month',
		color: 'violet',
		icon: IconCalendarMonth,
	},
	{
		value: 'none',
		label: 'No deadline',
		color: 'gray',
		icon: IconCalendarOff,
	},
];

const chipIcon = <IconCheck size={14} stroke={2.5} />;

const PAGE_SIZE_OPTIONS = ['10', '20', '50'] as const;

function startOfDay(date: Date) {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfDay(date: Date) {
	return new Date(
		date.getFullYear(),
		date.getMonth(),
		date.getDate(),
		23,
		59,
		59,
		999,
	);
}

function matchesDeadlineFilter(
	deadline: string | undefined,
	filter: DeadlineFilter,
	now = new Date(),
) {
	if (filter === 'all') {
		return true;
	}

	if (!deadline) {
		return filter === 'none';
	}

	const deadlineDate = new Date(deadline);
	if (Number.isNaN(deadlineDate.getTime())) {
		return filter === 'none';
	}

	if (filter === 'none') {
		return false;
	}

	const today = startOfDay(now);
	const deadlineDay = startOfDay(deadlineDate);

	if (filter === 'upcoming') {
		return deadlineDay.getTime() >= today.getTime();
	}

	if (filter === 'overdue') {
		return deadlineDay.getTime() < today.getTime();
	}

	if (filter === 'this-week') {
		const weekEnd = endOfDay(
			new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7),
		);
		return (
			deadlineDay.getTime() >= today.getTime() &&
			deadlineDate.getTime() <= weekEnd.getTime()
		);
	}

	if (filter === 'this-month') {
		const monthEnd = endOfDay(
			new Date(today.getFullYear(), today.getMonth() + 1, 0),
		);
		return (
			deadlineDay.getTime() >= today.getTime() &&
			deadlineDate.getTime() <= monthEnd.getTime()
		);
	}

	return true;
}

type GrantApplicationsListProps = {
	title: string;
	description: string;
	grantApplications: GrantApplicationInfo[];
	isLoading: boolean;
	isFetching: boolean;
	isError: boolean;
	onRefresh: () => void;
	emptyMessage?: string;
	errorMessage?: string;
	showAddGrant?: boolean;
	currentPage?: number;
	pageSize?: number;
	totalPages?: number;
	onPageChange?: (page: number) => void;
	onPageSizeChange?: (pageSize: number) => void;
};

function formatDate(value?: string) {
	if (!value) {
		return '—';
	}

	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}

	return new Intl.DateTimeFormat(undefined, {
		dateStyle: 'medium',
	}).format(date);
}

export function GrantApplicationsList({
	title,
	description,
	grantApplications,
	isLoading,
	isFetching,
	isError,
	onRefresh,
	emptyMessage = 'No grant applications found yet.',
	errorMessage = 'Could not load grant applications.',
	showAddGrant = true,
	currentPage = 1,
	pageSize = 10,
	totalPages = 1,
	onPageChange,
	onPageSizeChange,
}: GrantApplicationsListProps) {
	const [selectedGrantId, setSelectedGrantId] = useState<string | null>(null);
	const [editingGrantId, setEditingGrantId] = useState<string | null>(null);
	const [renamingGrantId, setRenamingGrantId] = useState<string | null>(null);
	const [renamingName, setRenamingName] = useState('');
	const skipRenameSaveRef = useRef(false);
	const [statusGrantId, setStatusGrantId] = useState<string | null>(null);
	const [assigneesGrantId, setAssigneesGrantId] = useState<string | null>(
		null,
	);
	const [deleteTarget, setDeleteTarget] =
		useState<GrantApplicationInfo | null>(null);
	const [deleteOpened, setDeleteOpened] = useState(false);
	const [addGrantOpened, setAddGrantOpened] = useState(false);
	const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
	const [deadlineFilter, setDeadlineFilter] =
		useState<DeadlineFilter>('all');
	const deleteMutation = useDeleteGrantApplicationMutation();
	const updateNameMutation = useUpdateGrantApplicationNameMutation();
	const showPagination = Boolean(onPageChange && onPageSizeChange);
	const resolvedTotalPages = Math.max(1, totalPages);

	const filteredGrantApplications = useMemo(
		() =>
			grantApplications.filter((grant) => {
				const matchesStatus =
					statusFilter === 'all' || grant.status === statusFilter;
				const matchesDeadline = matchesDeadlineFilter(
					grant.deadline,
					deadlineFilter,
				);
				return matchesStatus && matchesDeadline;
			}),
		[deadlineFilter, grantApplications, statusFilter],
	);

	const selectedGrant = useMemo(
		() =>
			grantApplications.find((grant) => grant.id === selectedGrantId) ??
			null,
		[grantApplications, selectedGrantId],
	);

	const editingGrant = useMemo(
		() =>
			grantApplications.find((grant) => grant.id === editingGrantId) ??
			null,
		[grantApplications, editingGrantId],
	);

	const assigneesGrant = useMemo(
		() =>
			grantApplications.find((grant) => grant.id === assigneesGrantId) ??
			null,
		[grantApplications, assigneesGrantId],
	);

	const statusGrant = useMemo(
		() =>
			grantApplications.find((grant) => grant.id === statusGrantId) ??
			null,
		[grantApplications, statusGrantId],
	);

	const hasActiveFilters =
		statusFilter !== 'all' || deadlineFilter !== 'all';

	function closeDelete() {
		if (deleteMutation.isPending) {
			return;
		}

		setDeleteOpened(false);
	}

	function handleDelete() {
		if (!deleteTarget) {
			return;
		}

		const grantApplicationId = Number(deleteTarget.id);
		if (!Number.isFinite(grantApplicationId)) {
			return;
		}

		deleteMutation.mutate(
			{
				grantApplicationId,
				grantApplicationKey: deleteTarget.id,
			},
			{
				onSuccess: () => {
					setDeleteOpened(false);
					if (selectedGrantId === deleteTarget.id) {
						setSelectedGrantId(null);
					}
					if (editingGrantId === deleteTarget.id) {
						setEditingGrantId(null);
					}
					if (renamingGrantId === deleteTarget.id) {
						setRenamingGrantId(null);
						setRenamingName('');
					}
				},
			},
		);
	}

	function startRenaming(grant: GrantApplicationInfo) {
		if (updateNameMutation.isPending) {
			return;
		}

		skipRenameSaveRef.current = false;
		setRenamingGrantId(grant.id);
		setRenamingName(grant.name);
	}

	function cancelRenaming() {
		setRenamingGrantId(null);
		setRenamingName('');
	}

	function saveRenaming(grant: GrantApplicationInfo) {
		if (skipRenameSaveRef.current) {
			skipRenameSaveRef.current = false;
			cancelRenaming();
			return;
		}

		const nextName = renamingName.trim();
		if (!nextName || nextName === grant.name) {
			cancelRenaming();
			return;
		}

		const grantApplicationId = Number(grant.id);
		if (!Number.isFinite(grantApplicationId)) {
			cancelRenaming();
			return;
		}

		updateNameMutation.mutate(
			{
				grantApplicationId,
				values: {name: nextName},
			},
			{
				onSuccess: () => {
					cancelRenaming();
				},
			},
		);
	}

	const showInitialLoader = isLoading && grantApplications.length === 0;

	return (
		<Stack gap='lg'>
			<Group justify='space-between' align='flex-start'>
				<Stack gap={4}>
					<Title order={2} c='var(--ink)'>
						{title}
					</Title>
					<Text c='var(--ink-soft)'>{description}</Text>
				</Stack>
				<Group gap='sm'>
					{showAddGrant ? (
						<Button
							variant='filled'
							color='teal'
							leftSection={<IconPlus size={16} />}
							onClick={() => setAddGrantOpened(true)}
						>
							Add grant
						</Button>
					) : null}
					<Button
						variant='light'
						color='teal'
						loading={isFetching}
						onClick={onRefresh}
					>
						Refresh
					</Button>
				</Group>
			</Group>

			{!showInitialLoader && !isError && grantApplications.length > 0 ? (
				<Paper p='md' radius='lg' withBorder bg='white'>
					<Stack gap='md'>
						<Stack gap={8}>
							<Text size='sm' fw={600} c='var(--ink)'>
								Status
							</Text>
							<Chip.Group
								multiple={false}
								value={statusFilter}
								onChange={(value) => {
									setStatusFilter(value as StatusFilter);
									if (currentPage !== 1) {
										onPageChange?.(1);
									}
								}}
							>
								<Group gap={8} wrap='wrap'>
									<Chip
										value='all'
										variant='light'
										color='teal'
										radius='xl'
										icon={chipIcon}
									>
										All
									</Chip>
									{GRANT_STATUS_OPTIONS.map((option) => (
										<Chip
											key={option.value}
											value={option.value}
											variant='light'
											radius='xl'
											color={statusBadgeColor(
												option.value,
											)}
											icon={chipIcon}
										>
											{option.label}
										</Chip>
									))}
								</Group>
							</Chip.Group>
						</Stack>

						<Divider
							label={
								<Text size='xs' c='dimmed' fw={600}>
									Deadline
								</Text>
							}
							labelPosition='left'
						/>

						<Chip.Group
							multiple={false}
							value={deadlineFilter}
							onChange={(value) => {
								setDeadlineFilter(value as DeadlineFilter);
								if (currentPage !== 1) {
									onPageChange?.(1);
								}
							}}
						>
							<Group gap={8} wrap='wrap'>
								{DEADLINE_FILTERS.map((option) => {
									const Icon = option.icon;
									return (
										<Chip
											key={option.value}
											value={option.value}
											variant='outline'
											radius='xl'
											color={option.color}
											icon={chipIcon}
										>
											<Group gap={6} wrap='nowrap'>
												<Icon size={14} stroke={1.7} />
												<span>{option.label}</span>
											</Group>
										</Chip>
									);
								})}
							</Group>
						</Chip.Group>

						{hasActiveFilters ? (
							<>
								<Divider />
								<Group justify='space-between' align='center'>
									<Group gap='xs' wrap='wrap'>
										<Text size='sm' c='dimmed'>
											Showing{' '}
											{filteredGrantApplications.length} of{' '}
											{grantApplications.length}
										</Text>
										<Pill.Group>
											{statusFilter !== 'all' ? (
												<Pill
													withRemoveButton
													onRemove={() =>
														setStatusFilter('all')
													}
												>
													Status:{' '}
													{formatStatusLabel(
														statusFilter,
													)}
												</Pill>
											) : null}
											{deadlineFilter !== 'all' ? (
												<Pill
													withRemoveButton
													onRemove={() =>
														setDeadlineFilter('all')
													}
												>
													Deadline:{' '}
													{
														DEADLINE_FILTERS.find(
															(option) =>
																option.value ===
																deadlineFilter,
														)?.label
													}
												</Pill>
											) : null}
										</Pill.Group>
									</Group>
									<Button
										size='compact-sm'
										variant='subtle'
										color='gray'
										onClick={() => {
											setStatusFilter('all');
											setDeadlineFilter('all');
											if (currentPage !== 1) {
												onPageChange?.(1);
											}
										}}
									>
										Clear all
									</Button>
								</Group>
							</>
						) : null}
					</Stack>
				</Paper>
			) : null}

			<Paper p='sm' radius='lg' withBorder bg='white'>
				{showInitialLoader ? (
					<Center py='xl'>
						<Loader color='teal' />
					</Center>
				) : null}

				{isError ? (
					<Center py='xl'>
						<Stack align='center' gap='sm'>
							<Text c='dimmed'>{errorMessage}</Text>
							<Button
								variant='light'
								color='teal'
								onClick={onRefresh}
							>
								Try again
							</Button>
						</Stack>
					</Center>
				) : null}

				{!showInitialLoader &&
				!isError &&
				grantApplications.length === 0 ? (
					<Center py='xl'>
						<Text c='dimmed'>{emptyMessage}</Text>
					</Center>
				) : null}

				{!showInitialLoader &&
				!isError &&
				grantApplications.length > 0 &&
				filteredGrantApplications.length === 0 ? (
					<Center py='xl'>
						<Stack align='center' gap='sm'>
							<Text c='dimmed'>
								No grants match the selected filters.
							</Text>
							<Button
								variant='light'
								color='teal'
								onClick={() => {
									setStatusFilter('all');
									setDeadlineFilter('all');
									if (currentPage !== 1) {
										onPageChange?.(1);
									}
								}}
							>
								Clear filters
							</Button>
						</Stack>
					</Center>
				) : null}

				{!showInitialLoader &&
				!isError &&
				filteredGrantApplications.length > 0 ? (
					<Table.ScrollContainer minWidth={980}>
						<Table striped highlightOnHover verticalSpacing='md'>
							<Table.Thead>
								<Table.Tr>
									<Table.Th></Table.Th>
									<Table.Th>Name</Table.Th>
									<Table.Th
										miw={120}
										style={{whiteSpace: 'nowrap'}}
									>
										
									</Table.Th>
									<Table.Th>Date added</Table.Th>
									<Table.Th>Deadline</Table.Th>
									<Table.Th
										miw={170}
										style={{whiteSpace: 'nowrap'}}
									>
										Status
									</Table.Th>
									<Table.Th
										miw={110}
										style={{whiteSpace: 'nowrap'}}
									>
										Assigned To
									</Table.Th>
									<Table.Th></Table.Th>
								</Table.Tr>
							</Table.Thead>
							<Table.Tbody>
								{filteredGrantApplications.map((grant, index) => (
									<Table.Tr key={grant.id}>
										<Table.Td>
											<Text size='sm' c='dimmed'>
												{index + 1}
											</Text>
										</Table.Td>
										<Table.Td>
											{renamingGrantId === grant.id ? (
												<TextInput
													size='sm'
													radius={0}
													value={renamingName}
													onChange={(event) =>
														setRenamingName(
															event.currentTarget
																.value,
														)
													}
													onBlur={() =>
														saveRenaming(grant)
													}
													onKeyDown={(event) => {
														if (
															event.key ===
															'Enter'
														) {
															event.preventDefault();
															event.currentTarget.blur();
														}
														if (
															event.key ===
															'Escape'
														) {
															event.preventDefault();
															skipRenameSaveRef.current =
																true;
															event.currentTarget.blur();
														}
													}}
													disabled={
														updateNameMutation.isPending
													}
													autoFocus
													aria-label={`Rename ${grant.name}`}
													styles={{
														input: {
															border: 'none',
															borderBottom:
																'1px solid var(--mantine-color-gray-4)',
															borderRadius: 0,
															paddingInline: 0,
															backgroundColor:
																'transparent',
														},
													}}
												/>
											) : (
												<Text
													size='sm'
													fw={600}
													style={{
														cursor: 'text',
													}}
													onClick={() =>
														startRenaming(grant)
													}
												>
													{grant.name}
												</Text>
											)}
										</Table.Td>
										<Table.Td miw={120}>
											<Anchor
												href={grant.applicationUrl}
												target='_blank'
												rel='noreferrer'
												size='sm'
												color='red'
												style={{
													color: 'red',
													whiteSpace: 'nowrap',
													display: 'inline-flex',
													alignItems: 'center',
													gap: 4,
												}}
											>
												<IconExternalLink size={14} />
												Open link
											</Anchor>
										</Table.Td>
										<Table.Td>
											<Text
												size='sm'
												style={{whiteSpace: 'nowrap'}}
											>
												{formatDate(grant.dateAdded)}
											</Text>
										</Table.Td>
										<Table.Td>
											<Text
												size='sm'
												style={{whiteSpace: 'nowrap'}}
											>
												{formatDate(grant.deadline)}
											</Text>
										</Table.Td>
										<Table.Td miw={170}>
											<Group gap={6} wrap='nowrap'>
												<Badge
													color={statusBadgeColor(
														grant.status,
													)}
													variant='light'
													tt='capitalize'
													style={{
														whiteSpace: 'nowrap',
													}}
												>
													{formatStatusLabel(
														grant.status,
													)}
												</Badge>
												<Tooltip label='Update status'>
													<ActionIcon
														size='sm'
														variant='light'
														color='blue'
														radius='md'
														aria-label={`Update status for ${grant.name}`}
														onClick={() =>
															setStatusGrantId(
																grant.id,
															)
														}
													>
														<IconPencil
															size={14}
														/>
													</ActionIcon>
												</Tooltip>
											</Group>
										</Table.Td>
										<Table.Td miw={110}>
											<Badge color='teal' variant='light'>
												{grant.assignees?.length ?? 0}
											</Badge>
										</Table.Td>
										
										<Table.Td>
											<Group gap={6} wrap='nowrap'>
												{/* <Button
													size='xs'
													variant='light'
													color='teal'
													leftSection={
														<IconEye size={14} />
													}
													onClick={() =>
														setSelectedGrantId(
															grant.id,
														)
													}
												>
													View
												</Button> */}
												<Button
													size='xs'
													variant='light'
													color='violet'
													leftSection={
														<IconUsers size={14} />
													}
													onClick={() =>
														setAssigneesGrantId(
															grant.id,
														)
													}
												>
													Assignees
												</Button>
												<Button
													size='xs'
													variant='light'
													color='gray'
													leftSection={
														<IconPencil size={14} />
													}
													onClick={() =>
														setEditingGrantId(
															grant.id,
														)
													}
												>
													Edit
												</Button>
												<Tooltip label='Delete grant'>
													<ActionIcon
														size='sm'
														variant='light'
														color='red'
														radius='md'
														aria-label={`Delete ${grant.name}`}
														loading={
															deleteMutation.isPending &&
															deleteTarget?.id ===
																grant.id
														}
														disabled={
															deleteMutation.isPending
														}
														onClick={() => {
															setDeleteTarget(
																grant,
															);
															setDeleteOpened(
																true,
															);
														}}
													>
														<IconTrash size={14} />
													</ActionIcon>
												</Tooltip>
											</Group>
										</Table.Td>
									</Table.Tr>
								))}
							</Table.Tbody>
						</Table>
					</Table.ScrollContainer>
				) : null}

				{showPagination &&
				!showInitialLoader &&
				!isError &&
				grantApplications.length > 0 ? (
					<Group
						justify='space-between'
						align='center'
						mt='md'
						wrap='wrap'
						gap='sm'
					>
						<Group gap='xs'>
							<Text size='sm' c='dimmed'>
								Rows per page
							</Text>
							<Select
								aria-label='Rows per page'
								data={[...PAGE_SIZE_OPTIONS]}
								value={String(pageSize)}
								onChange={(value) => {
									if (!value) {
										return;
									}
									onPageSizeChange?.(Number(value));
								}}
								allowDeselect={false}
								w={84}
								size='xs'
							/>
							<Text size='sm' c='dimmed'>
								Page {currentPage} of {resolvedTotalPages}
							</Text>
						</Group>
						<Pagination
							total={resolvedTotalPages}
							value={currentPage}
							onChange={(page) => onPageChange?.(page)}
							color='teal'
							radius='md'
							size='sm'
							withEdges
						/>
					</Group>
				) : null}
			</Paper>

			<GrantApplicationDetailsModal
				opened={Boolean(selectedGrantId)}
				grant={selectedGrant}
				onClose={() => setSelectedGrantId(null)}
			/>

			<UpdateGrantApplicationModal
				opened={Boolean(editingGrantId)}
				grant={editingGrant}
				onClose={() => setEditingGrantId(null)}
			/>

			<UpdateGrantApplicationStatusModal
				opened={Boolean(statusGrantId)}
				grant={statusGrant}
				onClose={() => setStatusGrantId(null)}
			/>

			<GrantApplicationAssigneesModal
				opened={Boolean(assigneesGrantId)}
				grant={assigneesGrant}
				onClose={() => setAssigneesGrantId(null)}
			/>

			{showAddGrant ? (
				<AddGrantApplicationModal
					opened={addGrantOpened}
					onClose={() => setAddGrantOpened(false)}
				/>
			) : null}

			<Modal
				opened={deleteOpened}
				onClose={closeDelete}
				onExitTransitionEnd={() => setDeleteTarget(null)}
				centered
				title={
					<Text size='sm' fw={700}>
						Delete grant application
					</Text>
				}
				radius='lg'
				closeOnClickOutside={!deleteMutation.isPending}
				closeOnEscape={!deleteMutation.isPending}
			>
				<Stack gap='sm'>
					<Text size='xs'>
						Are you sure you want to delete{' '}
						<Text span fw={700} size='xs'>
							{deleteTarget?.name}
						</Text>? This cannot be undone.
					</Text>
					<Group justify='flex-end'>
						<Button
							size='xs'
							variant='default'
							onClick={closeDelete}
							disabled={deleteMutation.isPending}
						>
							Cancel
						</Button>
						<Button
							size='xs'
							color='red'
							loading={deleteMutation.isPending}
							onClick={handleDelete}
						>
							Delete
						</Button>
					</Group>
				</Stack>
			</Modal>
		</Stack>
	);
}
