import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';

import ProtectedRoute from './components/ProtectedRoute.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';

import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import SignupCustomer from './pages/SignupCustomer.jsx';
import SignupWorker from './pages/SignupWorker.jsx';
import WorkerPublicProfile from './pages/WorkerPublicProfile.jsx';
import NotFound from './pages/NotFound.jsx';

import CustomerOverview from './pages/customer/CustomerOverview.jsx';
import CreateRequest from './pages/customer/CreateRequest.jsx';
import MyRequests from './pages/customer/MyRequests.jsx';
import RequestDetail from './pages/customer/RequestDetail.jsx';
import CustomerBookings from './pages/customer/CustomerBookings.jsx';
import CustomerReviews from './pages/customer/CustomerReviews.jsx';

import WorkerOverview from './pages/worker/WorkerOverview.jsx';
import WorkerRequests from './pages/worker/WorkerRequests.jsx';
import WorkerRequestDetail from './pages/worker/WorkerRequestDetail.jsx';
import WorkerQuotations from './pages/worker/WorkerQuotations.jsx';
import WorkerJobs from './pages/worker/WorkerJobs.jsx';
import WorkerEarnings from './pages/worker/WorkerEarnings.jsx';
import WorkerReviews from './pages/worker/WorkerReviews.jsx';
import WorkerAvailability from './pages/worker/WorkerAvailability.jsx';

import AdminOverview from './pages/admin/AdminOverview.jsx';
import AdminCustomers from './pages/admin/AdminCustomers.jsx';
import AdminWorkers from './pages/admin/AdminWorkers.jsx';
import AdminCategories from './pages/admin/AdminCategories.jsx';
import AdminRequests from './pages/admin/AdminRequests.jsx';
import AdminBookings from './pages/admin/AdminBookings.jsx';
import AdminReviews from './pages/admin/AdminReviews.jsx';

import Notifications from './pages/shared/Notifications.jsx';
import Profile from './pages/shared/Profile.jsx';
import Settings from './pages/shared/Settings.jsx';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const element = document.querySelector(hash);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup/customer" element={<SignupCustomer />} />
        <Route path="/signup/worker" element={<SignupWorker />} />
        <Route path="/workers/:id" element={<WorkerPublicProfile />} />

        <Route
          path="/customer"
          element={
            <ProtectedRoute role="CUSTOMER">
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<CustomerOverview />} />
          <Route path="requests/new" element={<CreateRequest />} />
          <Route path="requests" element={<MyRequests />} />
          <Route path="requests/:id" element={<RequestDetail />} />
          <Route path="bookings" element={<CustomerBookings />} />
          <Route path="reviews" element={<CustomerReviews />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        <Route
          path="/worker"
          element={
            <ProtectedRoute role="WORKER">
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<WorkerOverview />} />
          <Route path="requests" element={<WorkerRequests />} />
          <Route path="requests/:id" element={<WorkerRequestDetail />} />
          <Route path="quotations" element={<WorkerQuotations />} />
          <Route path="jobs" element={<WorkerJobs />} />
          <Route path="earnings" element={<WorkerEarnings />} />
          <Route path="reviews" element={<WorkerReviews />} />
          <Route path="availability" element={<WorkerAvailability />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        <Route
          path="/admin"
          element={
            <ProtectedRoute role="ADMIN">
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminOverview />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="workers" element={<AdminWorkers />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="requests" element={<AdminRequests />} />
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="reviews" element={<AdminReviews />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
