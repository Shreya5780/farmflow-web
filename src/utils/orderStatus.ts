import type { OrderStatus } from '../types'

/** MUI Chip color for each order status. */
export const orderStatusColor = (
  status: OrderStatus,
): 'warning' | 'success' | 'error' | 'info' | 'default' => {
  switch (status) {
    case 'PENDING':
      return 'warning'
    case 'ACCEPTED':
      return 'info'
    case 'FULFILLED':
      return 'success'
    case 'DECLINED':
      return 'error'
    default:
      return 'default'
  }
}
