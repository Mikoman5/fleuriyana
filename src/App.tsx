import { Navigate, Outlet, Route, Routes } from 'react-router';
import { BottomNav } from './components/BottomNav';
import { NativeBackButton } from './native/NativeBackButton';
import { ReminderSync } from './reminders/ReminderSync';
import { AddOrchid } from './screens/AddOrchid';
import { Care } from './screens/Care';
import { EditOrchid } from './screens/EditOrchid';
import { Home } from './screens/Home';
import { Journal } from './screens/Journal';
import { More } from './screens/More';
import { OrchidDetailScreen } from './screens/OrchidDetail';
import { Orchids } from './screens/Orchids';

/** Screens that show the bottom menu. Forms are full-screen without it. */
function WithNav() {
  return (
    <>
      <Outlet />
      <BottomNav />
    </>
  );
}

export function App() {
  return (
    <div className="shell">
      <Routes>
        <Route element={<WithNav />}>
          <Route path="/" element={<Home />} />
          <Route path="/orchids" element={<Orchids />} />
          <Route path="/orchids/:id" element={<OrchidDetailScreen />} />
          <Route path="/care" element={<Care />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/more" element={<More />} />
        </Route>
        <Route path="/add" element={<AddOrchid />} />
        <Route path="/orchids/:id/edit" element={<EditOrchid />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ReminderSync />
      <NativeBackButton />
    </div>
  );
}
