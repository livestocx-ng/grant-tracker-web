import {useEffect, useState} from 'react';
import {
	ActionIcon,
	Box,
	Button,
	Group,
	Loader,
	Modal,
	MultiSelect,
	Paper,
	Stack,
	Text,
	ThemeIcon,
	Title,
	Tooltip,
} from '@mantine/core';
import {
	IconUserMinus,
	IconUserPlus,
	IconUsers,
} from '@tabler/icons-react';
import type {GrantApplicationInfo} from '@/core/sdk/grant-tracker';
import useAddGrantApplicationAssigneesMutation from '@/core/hooks/grant/useAddGrantApplicationAssigneesMutation';
import useFetchUnassignedGrantApplicationAssigneesQuery from '@/core/hooks/grant/useFetchUnassignedGrantApplicationAssigneesQuery';
import useRemoveGrantApplicationAssigneesMutation from '@/core/hooks/grant/useRemoveGrantApplicationAssigneesMutation';

type GrantApplicationAssigneesModalProps = {
	opened: boolean;
	onClose: () => void;
	grant: GrantApplicationInfo | null;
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
		timeStyle: 'short',
	}).format(date);
}

function personName(person?: {
	firstName?: string;
	lastName?: string;
	email?: string;
}) {
	if (!person) {
		return 'Unknown';
	}

	const fullName = [person.firstName, person.lastName]
		.filter(Boolean)
		.join(' ');
	return fullName || person.email || 'Unknown';
}

export function GrantApplicationAssigneesModal({
	opened,
	onClose,
	grant,
}: GrantApplicationAssigneesModalProps) {
	const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
	const [assigneeToRemove, setAssigneeToRemove] = useState<{
		id: string;
		name: string;
	} | null>(null);

	const addAssigneesMutation = useAddGrantApplicationAssigneesMutation();
	const removeAssigneesMutation =
		useRemoveGrantApplicationAssigneesMutation();

	const grantApplicationId = grant ? Number(grant.id) : undefined;
	const {
		data: unassignedAssignees = [],
		isLoading: isLoadingUnassignedAssignees,
		isFetching: isFetchingUnassignedAssignees,
	} = useFetchUnassignedGrantApplicationAssigneesQuery({
		grantApplicationId,
		enabled: opened && Boolean(grantApplicationId),
	});

	useEffect(() => {
		setAssigneeIds([]);
		setAssigneeToRemove(null);
	}, [grant?.id, opened]);

	if (!grant) {
		return (
			<Modal
				opened={opened}
				onClose={onClose}
				centered
				title='Manage assignees'
			>
				<Text size='sm' c='dimmed'>
					No grant selected.
				</Text>
			</Modal>
		);
	}

	const isBusy =
		addAssigneesMutation.isPending || removeAssigneesMutation.isPending;

	const unassignedAssigneeOptions = unassignedAssignees.map((account) => ({
		value: account.id,
		label: `${[account.firstName, account.lastName].filter(Boolean).join(' ')} (${account.email})`,
	}));

	function handleAddAssignees() {
		const ids = assigneeIds.map((id) => id.trim()).filter(Boolean);
		if (!grantApplicationId || ids.length === 0) {
			return;
		}

		addAssigneesMutation.mutate(
			{
				grantApplicationId,
				assigneeIds: ids,
			},
			{
				onSuccess: () => setAssigneeIds([]),
			},
		);
	}

	function handleRemoveAssignee() {
		if (!assigneeToRemove || !grantApplicationId) {
			return;
		}

		removeAssigneesMutation.mutate(
			{
				grantApplicationId,
				assigneeIds: [assigneeToRemove.id],
			},
			{
				onSuccess: () => setAssigneeToRemove(null),
			},
		);
	}

	return (
		<>
			<Modal
				opened={opened}
				onClose={onClose}
				centered
				size='lg'
				radius='lg'
				padding='md'
				title={
					<Stack gap={4}>
						<Group gap={6}>
							<ThemeIcon
								size={28}
								radius='md'
								variant='light'
								color='teal'
							>
								<IconUsers size={14} />
							</ThemeIcon>
							<Title order={5} c='var(--ink)' fz='md'>
								Manage assignees
							</Title>
						</Group>
						<Text size='xs' c='dimmed'>
							{grant.name}
						</Text>
					</Stack>
				}
			>
				<Stack gap='md'>
					<Paper radius='md' p='sm' withBorder bg='white'>
						<Stack gap='xs'>
							<Group gap={4} justify='space-between'>
								<Group gap={4}>
									<IconUserPlus size={14} />
									<Text size='sm' fw={600}>
										Add assignees
									</Text>
								</Group>
								{isFetchingUnassignedAssignees ? (
									<Loader size={14} color='teal' />
								) : null}
							</Group>
							<Text size='xs' c='dimmed'>
								Select people who are not yet assigned to this
								grant.
							</Text>
							{isLoadingUnassignedAssignees ? (
								<Group justify='center' py='xs'>
									<Loader size='sm' color='teal' />
								</Group>
							) : (
								<MultiSelect
									size='xs'
									placeholder={
										unassignedAssigneeOptions.length
											? 'Select assignees'
											: 'No unassigned people available'
									}
									data={unassignedAssigneeOptions}
									value={assigneeIds}
									onChange={setAssigneeIds}
									disabled={
										isBusy ||
										unassignedAssigneeOptions.length === 0
									}
									searchable
									clearable
									nothingFoundMessage='No matching people'
								/>
							)}
							<Button
								size='xs'
								leftSection={<IconUserPlus size={14} />}
								color='teal'
								variant='light'
								onClick={handleAddAssignees}
								loading={addAssigneesMutation.isPending}
								disabled={assigneeIds.length === 0}
							>
								Add assignees
							</Button>
						</Stack>
					</Paper>

					{grant.assignees?.length ? (
						<Stack gap='xs'>
							<Text size='xs' fw={700} tt='uppercase' c='dimmed'>
								People assigned ({grant.assignees.length})
							</Text>
							{grant.assignees.map((item) => (
								<Paper
									key={item.id}
									radius='md'
									p='sm'
									withBorder
									bg='white'
								>
									<Group
										justify='space-between'
										align='flex-start'
										gap='sm'
										wrap='nowrap'
									>
										<Stack gap={1} style={{flex: 1}}>
											<Text size='sm' fw={600}>
												{personName(item.assignee)}
											</Text>
											<Text size='xs' c='dimmed'>
												{item.assignee?.email ?? '—'}
											</Text>
										</Stack>

										<Group
											gap='xs'
											align='flex-start'
											wrap='nowrap'
										>
											<Box ta='right'>
												<Text
													size='10px'
													tt='uppercase'
													fw={700}
													c='dimmed'
												>
													Assigned by
												</Text>
												<Text size='xs' fw={600}>
													{personName(item.assignedBy)}
												</Text>
												<Text
													size='10px'
													c='dimmed'
													mt={2}
												>
													{formatDate(item.assignedAt)}
												</Text>
											</Box>
											<Tooltip label='Remove assignee'>
												<ActionIcon
													size='sm'
													variant='light'
													color='red'
													radius='md'
													disabled={isBusy}
													onClick={() =>
														setAssigneeToRemove({
															id: item.id,
															name: personName(
																item.assignee,
															),
														})
													}
												>
													<IconUserMinus size={14} />
												</ActionIcon>
											</Tooltip>
										</Group>
									</Group>
								</Paper>
							))}
						</Stack>
					) : (
						<Paper
							radius='md'
							p='md'
							withBorder
							style={{
								background: 'rgba(15, 107, 99, 0.03)',
								borderStyle: 'dashed',
								borderColor: 'rgba(15, 107, 99, 0.2)',
							}}
						>
							<Stack align='center' gap={4}>
								<ThemeIcon
									size={32}
									radius='xl'
									variant='light'
									color='teal'
								>
									<IconUsers size={16} />
								</ThemeIcon>
								<Text size='sm' fw={600}>
									No assignees yet
								</Text>
								<Text size='xs' c='dimmed' ta='center'>
									People assigned to this grant will show up
									here.
								</Text>
							</Stack>
						</Paper>
					)}

					<Group justify='flex-end'>
						<Button
							size='xs'
							variant='default'
							onClick={onClose}
							disabled={isBusy}
						>
							Close
						</Button>
					</Group>
				</Stack>
			</Modal>

			<Modal
				opened={Boolean(assigneeToRemove)}
				onClose={() => setAssigneeToRemove(null)}
				centered
				title={
					<Text size='sm' fw={700}>
						Remove assignee
					</Text>
				}
				radius='lg'
			>
				<Stack gap='sm'>
					<Text size='xs'>
						Remove{' '}
						<Text span fw={700} size='xs'>
							{assigneeToRemove?.name}
						</Text>{' '}
						from this grant application?
					</Text>
					<Group justify='flex-end'>
						<Button
							size='xs'
							variant='default'
							onClick={() => setAssigneeToRemove(null)}
							disabled={isBusy}
						>
							Cancel
						</Button>
						<Button
							size='xs'
							color='red'
							loading={removeAssigneesMutation.isPending}
							onClick={handleRemoveAssignee}
						>
							Remove
						</Button>
					</Group>
				</Stack>
			</Modal>
		</>
	);
}
