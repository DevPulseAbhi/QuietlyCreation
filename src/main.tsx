import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './contexts/AuthContext'
import { CustomerDataProvider } from './contexts/CustomerDataContext'
import { firebaseAuthService } from './features/auth/firebaseAuthService'
import { firebaseCustomerDataService } from './features/firestore/firestoreService'
import './styles/global.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <CustomerDataProvider service={firebaseCustomerDataService}>
        <AuthProvider service={firebaseAuthService}>
          <App />
        </AuthProvider>
      </CustomerDataProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
