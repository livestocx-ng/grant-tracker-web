import {useState} from 'react';
import {Button, Group, Modal, Select, Stack, Text} from '@mantine/core';
import type {
	GrantApplicationInfo,
	GrantControllerUpdateGrantApplicationStatusStatusEnum,
} from '@/core/sdk/grant-tracker';
import useUpdateGrantApplicationStatusMutation from '@/core/hooks/grant/useUpdateGrantApplicationStatusMutation';
import {GRANT_STATUS_OPTIONS} from '@/core/utils/grant-status';

type UpdateGrantApplicationStatusModalProps = {
	opened: boolean;
	onClose: () => void;
	grant: GrantApplicationInfo | null;
};

type StatusFormProps = {
	grant: GrantApplicationInfo;
	onClose: () => void;
};

function StatusForm({grant, onClose}: StatusFormProps) {
	const [status, setStatus] = useState<string | null>(grant.status);
	const {isPending, mutate} = useUpdateGrantApplicationStatusMutation();

	function handleSubmit() {
		if (!status || status === grant.status) {
			return;
		}

		const grantApplicationId = Number(grant.id);
		if (!Number.isFinite(grantApplicationId)) {
			return;
		}

		mutate(
			{
				grantApplicationId,
				status: status as GrantControllerUpdateGrantApplicationStatusStatusEnum,
			},
			{
				onSuccess: () => onClose(),
			},
		);
	}

	return (
		<Stack gap='md'>
			<Select
				label='Status'
				placeholder='Select status'
				data={GRANT_STATUS_OPTIONS.map((option) => ({
					value: option.value,
					label: option.label,
				}))}
				value={status}
				onChange={setStatus}
				disabled={isPending}
				allowDeselect={false}
			/>
			<Group justify='flex-end'>
				<Button
					variant='default'
					onClick={onClose}
					disabled={isPending}
				>
					Cancel
				</Button>
				<Button
					color='teal'
					loading={isPending}
					disabled={!status || status === grant.status}
					onClick={handleSubmit}
				>
					Save status
				</Button>
			</Group>
		</Stack>
	);
}

export function UpdateGrantApplicationStatusModal({
	opened,
	onClose,
	grant,
}: UpdateGrantApplicationStatusModalProps) {
	return (
		<Modal
			opened={opened}
			onClose={onClose}
			centered
			radius='lg'
			title={
				grant ? (
					<Stack gap={2}>
						<Text size='sm' fw={700}>
							Update status
						</Text>
						<Text size='xs' c='dimmed'>
							{grant.name}
						</Text>
					</Stack>
				) : (
					'Update status'
				)
			}
		>
			{grant ? (
				<StatusForm key={grant.id} grant={grant} onClose={onClose} />
			) : (
				<Text size='sm' c='dimmed'>
					No grant selected.
				</Text>
			)}
		</Modal>
	);
}
