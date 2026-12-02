import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './Layout'
import Dashboard from './pages/Dashboard'
import Employees from './pages/Employees'
import Locations from './pages/Locations'
import Schedule from './pages/Schedule'
import Availability from './pages/Availability'
import SicknessWorkflow from './pages/SicknessWorkflow'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="tyontekijat" element={<Employees />} />
        <Route path="siivouskohteet" element={<Locations />} />
        <Route path="vuorosuunnittelu" element={<Schedule />} />
        <Route path="saatavuus" element={<Availability />} />
        <Route path="sairauksien-hallinta" element={<SicknessWorkflow />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
