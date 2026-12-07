import { createContext, useContext, type ReactNode } from 'react'
import type { CustomerDataService } from '../features/customer/types'

const CustomerDataContext = createContext<CustomerDataService | null>(null)

type CustomerDataProviderProps = {
  children: ReactNode
  service?: CustomerDataService
}

export function CustomerDataProvider({ children, service }: CustomerDataProviderProps) {
  return (
    <CustomerDataContext.Provider value={service ?? null}>
      {children}
    </CustomerDataContext.Provider>
  )
}

export function useCustomerDataService() {
  return useContext(CustomerDataContext)
}
