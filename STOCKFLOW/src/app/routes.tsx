import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { LoginPage } from '../modules/auth/LoginPage';
import { useAuthStore } from '../stores/useAuthStore';
import { useT } from '../stores/useLocaleStore';
import type { Permission } from '../types/domain';

const DashboardPage = lazy(() =>
  import('../modules/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ProductsPage = lazy(() =>
  import('../modules/products/ProductsPage').then((m) => ({ default: m.ProductsPage }))
);
const ProductDetailPage = lazy(() =>
  import('../modules/products/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const CategoriesPage = lazy(() =>
  import('../modules/categories/CategoriesPage').then((m) => ({ default: m.CategoriesPage }))
);
const UnitsPage = lazy(() =>
  import('../modules/categories/UnitsPage').then((m) => ({ default: m.UnitsPage }))
);
const WarehousesPage = lazy(() =>
  import('../modules/warehouses/WarehousesPage').then((m) => ({ default: m.WarehousesPage }))
);
const WarehouseDetailPage = lazy(() =>
  import('../modules/warehouses/WarehouseDetailPage').then((m) => ({ default: m.WarehouseDetailPage }))
);
const InventoryPage = lazy(() =>
  import('../modules/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const BatchesSerialsPage = lazy(() =>
  import('../modules/inventory/BatchesSerialsPage').then((m) => ({ default: m.BatchesSerialsPage }))
);
const ReservationsPage = lazy(() =>
  import('../modules/inventory/ReservationsPage').then((m) => ({ default: m.ReservationsPage }))
);
const StockMovementsPage = lazy(() =>
  import('../modules/inventory/StockMovementsPage').then((m) => ({ default: m.StockMovementsPage }))
);
const PurchaseOrdersPage = lazy(() =>
  import('../modules/operations/PurchaseOrdersPage').then((m) => ({ default: m.PurchaseOrdersPage }))
);
const GoodsReceivingPage = lazy(() =>
  import('../modules/operations/GoodsReceivingPage').then((m) => ({ default: m.GoodsReceivingPage }))
);
const StockIssuesPage = lazy(() =>
  import('../modules/operations/StockIssuesPage').then((m) => ({ default: m.StockIssuesPage }))
);
const StockTransfersPage = lazy(() =>
  import('../modules/operations/StockTransfersPage').then((m) => ({ default: m.StockTransfersPage }))
);
const StockAdjustmentsPage = lazy(() =>
  import('../modules/operations/StockAdjustmentsPage').then((m) => ({
    default: m.StockAdjustmentsPage,
  }))
);
const StocktakingPage = lazy(() =>
  import('../modules/operations/StocktakingPage').then((m) => ({ default: m.StocktakingPage }))
);
const ReturnsPage = lazy(() =>
  import('../modules/operations/ReturnsPage').then((m) => ({ default: m.ReturnsPage }))
);
const SuppliersPage = lazy(() =>
  import('../modules/management/SuppliersPage').then((m) => ({ default: m.SuppliersPage }))
);
const ReportsPage = lazy(() =>
  import('../modules/management/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const NotificationsPage = lazy(() =>
  import('../modules/management/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const OrganizationPage = lazy(() =>
  import('../modules/admin/OrganizationPage').then((m) => ({ default: m.OrganizationPage }))
);
const UsersRolesPage = lazy(() =>
  import('../modules/admin/UsersRolesPage').then((m) => ({ default: m.UsersRolesPage }))
);
const AuditLogsPage = lazy(() =>
  import('../modules/admin/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage }))
);
const SettingsPage = lazy(() =>
  import('../modules/admin/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteFallback() {
  const { t } = useT();
  return <div className="p-8 text-center text-xs text-slate-500">{t.common.loading}</div>;
}

function AuthGuard({ children }: { children: ReactNode }) {
  const isCheckingSession = useAuthStore((s) => s.isCheckingSession);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { t } = useT();

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center text-xs text-slate-600">
        {t.common.loading}
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function PermissionGuard({
  permission,
  children,
}: {
  permission: Permission;
  children: ReactNode;
}) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const { t } = useT();
  if (!hasPermission(permission)) {
    return (
      <Card>
        <ErrorState title={t.common.accessRestricted} description={t.common.permissionDenied} />
      </Card>
    );
  }
  return <>{children}</>;
}

export function AppRoutes() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route
            path="/login"
            element={isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />}
          />

          <Route
            element={
              <AuthGuard>
                <AppShell />
              </AuthGuard>
            }
          >
            <Route
              path="/"
              element={
                <PermissionGuard permission="dashboard.view">
                  <DashboardPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/products"
              element={
                <PermissionGuard permission="products.view">
                  <ProductsPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/products/:id"
              element={
                <PermissionGuard permission="products.view">
                  <ProductDetailPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/categories"
              element={
                <PermissionGuard permission="categories.view">
                  <CategoriesPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/units"
              element={
                <PermissionGuard permission="units.view">
                  <UnitsPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/warehouses"
              element={
                <PermissionGuard permission="warehouses.view">
                  <WarehousesPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/warehouses/:id"
              element={
                <PermissionGuard permission="warehouses.view">
                  <WarehouseDetailPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/inventory"
              element={
                <PermissionGuard permission="inventory.view">
                  <InventoryPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/batches-serials"
              element={
                <PermissionGuard permission="inventory.view">
                  <BatchesSerialsPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/reservations"
              element={
                <PermissionGuard permission="inventory.view">
                  <ReservationsPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/stock-movements"
              element={
                <PermissionGuard permission="movements.view">
                  <StockMovementsPage />
                </PermissionGuard>
              }
            />

            {/* Operations Modules */}
            <Route
              path="/purchase-orders"
              element={
                <PermissionGuard permission="po.view">
                  <PurchaseOrdersPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/goods-receiving"
              element={
                <PermissionGuard permission="receiving.view">
                  <GoodsReceivingPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/stock-issues"
              element={
                <PermissionGuard permission="issues.view">
                  <StockIssuesPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/stock-transfers"
              element={
                <PermissionGuard permission="transfers.view">
                  <StockTransfersPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/stock-adjustments"
              element={
                <PermissionGuard permission="adjustments.view">
                  <StockAdjustmentsPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/stocktaking"
              element={
                <PermissionGuard permission="stocktaking.view">
                  <StocktakingPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/returns"
              element={
                <PermissionGuard permission="returns.view">
                  <ReturnsPage />
                </PermissionGuard>
              }
            />

            {/* Management */}
            <Route
              path="/suppliers"
              element={
                <PermissionGuard permission="suppliers.view">
                  <SuppliersPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/reports"
              element={
                <PermissionGuard permission="reports.view">
                  <ReportsPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/notifications"
              element={
                <PermissionGuard permission="notifications.view">
                  <NotificationsPage />
                </PermissionGuard>
              }
            />

            {/* Administration */}
            <Route
              path="/organization"
              element={
                <PermissionGuard permission="org.manage">
                  <OrganizationPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/users-roles"
              element={
                <PermissionGuard permission="users.manage">
                  <UsersRolesPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/audit-logs"
              element={
                <PermissionGuard permission="audit.view">
                  <AuditLogsPage />
                </PermissionGuard>
              }
            />
            <Route
              path="/settings"
              element={
                <PermissionGuard permission="settings.manage">
                  <SettingsPage />
                </PermissionGuard>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
