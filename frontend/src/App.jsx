import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './components/ui';
import { RequireRole, PublicOnly } from './components/layout/Guards';
import AppShell from './components/layout/AppShell';
import { Loader } from './components/anim';
import Landing from './pages/Landing';
import Login from './pages/Login';
import NotFound from './pages/NotFound';

// Role areas are code-split so a student never downloads the teacher bundle, and vice versa.
const T = {
  Dashboard: lazy(() => import('./pages/teacher/Dashboard')),
  Students: lazy(() => import('./pages/teacher/Students')),
  StudentDetail: lazy(() => import('./pages/teacher/StudentDetail')),
  Schedule: lazy(() => import('./pages/teacher/Schedule')),
  Attendance: lazy(() => import('./pages/teacher/Attendance')),
  Homework: lazy(() => import('./pages/teacher/Homework')),
  HomeworkDetail: lazy(() => import('./pages/teacher/HomeworkDetail')),
  Tests: lazy(() => import('./pages/teacher/Tests')),
  TestDetail: lazy(() => import('./pages/teacher/TestDetail')),
  Reports: lazy(() => import('./pages/teacher/Reports')),
  Settings: lazy(() => import('./pages/teacher/Settings')),
  Leaderboard: lazy(() => import('./pages/teacher/Leaderboard')),
  Chat: lazy(() => import('./pages/Chat')),
};
const S = {
  Dashboard: lazy(() => import('./pages/student/Dashboard')),
  Schedule: lazy(() => import('./pages/student/Schedule')),
  Homework: lazy(() => import('./pages/student/Homework')),
  HomeworkDetail: lazy(() => import('./pages/student/HomeworkDetail')),
  Attendance: lazy(() => import('./pages/student/Attendance')),
  Marks: lazy(() => import('./pages/student/Marks')),
  Profile: lazy(() => import('./pages/student/Profile')),
  Rewards: lazy(() => import('./pages/student/Rewards')),
  Chat: lazy(() => import('./pages/Chat')),
};

export default function App() {
  return (
    <ThemeProvider>
      {/* reducedMotion="user" makes every framer-motion animation respect prefers-reduced-motion */}
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <AuthProvider>
            <ToastProvider>
              <Suspense fallback={<Loader full />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />

                  <Route path="/teacher" element={<RequireRole role="TEACHER" />}>
                    <Route element={<AppShell />}>
                      <Route index element={<T.Dashboard />} />
                      <Route path="students" element={<T.Students />} />
                      <Route path="students/:id" element={<T.StudentDetail />} />
                      <Route path="schedule" element={<T.Schedule />} />
                      <Route path="attendance" element={<T.Attendance />} />
                      <Route path="homework" element={<T.Homework />} />
                      <Route path="homework/:id" element={<T.HomeworkDetail />} />
                      <Route path="tests" element={<T.Tests />} />
                      <Route path="tests/:id" element={<T.TestDetail />} />
                      <Route path="reports" element={<T.Reports />} />
                      <Route path="settings" element={<T.Settings />} />
                      <Route path="leaderboard" element={<T.Leaderboard />} />
                      <Route path="chat" element={<T.Chat teacher />} />
                    </Route>
                  </Route>

                  <Route path="/student" element={<RequireRole role="STUDENT" />}>
                    <Route element={<AppShell />}>
                      <Route index element={<S.Dashboard />} />
                      <Route path="schedule" element={<S.Schedule />} />
                      <Route path="homework" element={<S.Homework />} />
                      <Route path="homework/:id" element={<S.HomeworkDetail />} />
                      <Route path="attendance" element={<S.Attendance />} />
                      <Route path="marks" element={<S.Marks />} />
                      <Route path="profile" element={<S.Profile />} />
                      <Route path="rewards" element={<S.Rewards />} />
                      <Route path="chat" element={<S.Chat />} />
                    </Route>
                  </Route>

                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </ToastProvider>
          </AuthProvider>
        </BrowserRouter>
      </MotionConfig>
    </ThemeProvider>
  );
}
