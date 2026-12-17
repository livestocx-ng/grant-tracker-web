import { useMutation, useQueryClient } from '@tanstack/react-query'
import { showNotification } from '@mantine/notifications'
import { nprogress } from '@mantine/nprogress'
import { grantApi } from '@/core/api/sdk'
import type {
  GrantApplicationInfo,
  UpdateGrantApplicationNameDto,
} from '@/core/sdk/grant-tracker'
import { useAppContext } from '@/core/context'

export default function useUpdateGrantApplicationNameMutation() {
  const queryClient = useQueryClient()
  const { grantApplications, setGrantApplications } = useAppContext()

  return useMutation({
    mutationFn: async (payload: {
      grantApplicationId: number
      values: UpdateGrantApplicationNameDto
    }) => {
      nprogress.start()

      const { data } = await grantApi.grantControllerUpdateGrantApplicationName(
        payload.grantApplicationId,
        payload.values,
      )

      console.log('[UPDATED-GRANT-APPLICATION-NAME] :: ', data)

      return data
    },
    onError: () => {
      nprogress.reset()
    },
    onSuccess(data: GrantApplicationInfo) {
      nprogress.reset()

      setGrantApplications(
        grantApplications.map((grant: GrantApplicationInfo) =>
          grant.id === data.id ? { ...grant, ...data } : grant,
        ),
      )

      void queryClient.invalidateQueries({
        queryKey: ['fetch-grant-applications'],
      })
      void queryClient.invalidateQueries({
        queryKey: ['fetch-assigned-grant-applications'],
      })

      showNotification({
        color: 'green',
        title: 'Message',
        message: 'Grant application name was updated successfully.',
        autoClose: 3000,
      })
    },
  })
}
