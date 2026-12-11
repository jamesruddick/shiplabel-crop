import type { RouteObject } from 'react-router';
import { Layout } from '@/components/Layout';
import { CarrierPage } from '@/pages/CarrierPage';
import { RouteCrashPage } from '@/pages/ErrorPage';
import { Home } from '@/pages/Home';
import { NotFound } from '@/pages/NotFound';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <RouteCrashPage standalone />,
    children: [
      {
        errorElement: <RouteCrashPage />,
        children: [
          { index: true, element: <Home /> },
          { path: 'crop/:carrier', element: <CarrierPage /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
];
