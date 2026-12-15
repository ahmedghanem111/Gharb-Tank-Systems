import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Sidebar } from '../components/layout/Sidebar';
import { LoginPage } from '../modules/auth/LoginPage';
import { PurchaseOrdersPage } from '../modules/operations/PurchaseOrdersPage';
import { ProductFormModal } from '../modules/products/ProductFormModal';
import { stockflowApi } from '../services/stockflowApi';
import { useAuthStore } from '../stores/useAuthStore';
import { useInventoryStore } from '../stores/useInventoryStore';
import { useLocaleStore } from '../stores/useLocaleStore';

describe('STOCKFLOW Frontend Integration & UI Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useLocaleStore.setState({ locale: 'en' });
    useAuthStore.setState({
      isInitialized: true,
      isCheckingSession: false,
      isAuthenticated: true,
      permissions: ['dashboard.view', 'products.view', 'po.view', 'po.approve', 'po.create'],
      currentUser: {
        id: 'u1',
        companyId: 'c1',
        fullName: 'Tariq Admin',
        fullNameAr: 'طارق المدير',
        email: 'tariq@sf.local',
        roleId: 'r1',
        roleName: 'Purchasing Manager',
        scopeType: 'company',
        scopedWarehouseIds: [],
        status: 'active',
        avatarInitials: 'TA',
        lastActiveAt: new Date().toISOString(),
      },
    });
    useInventoryStore.setState({
      categories: [
        {
          id: 'cat1',
          name: 'Electronics',
          nameAr: 'إلكترونيات',
          code: 'ELC',
          parentId: null,
          description: '',
          status: 'active',
        },
      ],
      brands: [
        { id: 'brd1', name: 'Siemens', nameAr: 'سيمنز', code: 'SIE', country: 'DE', status: 'active' },
      ],
      suppliers: [
        {
          id: 'sup1',
          code: 'SUP-1',
          name: 'Global Supply',
          nameAr: 'التوريد العالمي',
          contactPerson: 'Omar',
          phone: '123456',
          email: 'sup@test.io',
          address: 'Riyadh',
          taxId: 'TX1',
          leadTimeDays: 5,
          onTimeRate: 98,
          status: 'active',
          notes: '',
        },
      ],
      warehouses: [
        {
          id: 'wh1',
          code: 'WH-1',
          name: 'Main WH',
          nameAr: 'المستودع الرئيسي',
          branchName: 'Riyadh',
          address: 'Riyadh',
          managerName: 'Ali',
          phone: '12345',
          email: 'wh@test.io',
          status: 'active',
          capacityUnits: 1000,
          description: '',
        },
      ],
      products: [],
      notifications: [],
    });
  });

  it('renders LoginPage setup mode when uninitialized and login error on failed sign-in', async () => {
    useAuthStore.setState({
      isInitialized: false,
      isCheckingSession: false,
      isAuthenticated: false,
    });
    const { container, rerender } = render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Initialize System Workspace/i)).toBeInTheDocument();

    act(() => {
      useAuthStore.setState({
        isInitialized: true,
        login: vi.fn().mockRejectedValue(new Error('Invalid email or password')),
      });
    });
    rerender(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const emailInput = container.querySelector('input[type="email"]') as HTMLInputElement;
    const passInput = container.querySelector('input[type="password"]') as HTMLInputElement;
    expect(emailInput).toBeTruthy();
    expect(passInput).toBeTruthy();

    fireEvent.change(emailInput, { target: { value: 'wrong@sf.local' } });
    fireEvent.change(passInput, { target: { value: 'BadPass#1' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password');
    });
  });

  it('enforces RBAC permissions on Sidebar navigation and supports Arabic RTL switching', () => {
    const { rerender } = render(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>
    );

    expect(screen.getAllByText('Dashboard').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Purchase Orders').length).toBeGreaterThan(0);
    expect(screen.queryByText('Users & Roles')).not.toBeInTheDocument();
    expect(screen.queryByText('Settings')).not.toBeInTheDocument();

    act(() => {
      useLocaleStore.getState().setLocale('ar');
    });
    rerender(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>
    );
    expect(screen.getAllByText('لوحة التحكم').length).toBeGreaterThan(0);
    expect(screen.getAllByText('أوامر الشراء').length).toBeGreaterThan(0);
  });

  it('validates required product fields in ProductFormModal before submitting', async () => {
    const onClose = vi.fn();
    const { container } = render(<ProductFormModal open onClose={onClose} editingProduct={null} />);

    const skuInput = container.querySelector('input[name="sku"]') as HTMLInputElement;
    expect(skuInput).toBeTruthy();
    fireEvent.change(skuInput, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  it('loads PurchaseOrdersPage from backend API and triggers approve action', async () => {
    const listMock = vi.spyOn(stockflowApi, 'listPurchaseOrders').mockResolvedValueOnce({
      success: true,
      data: [
        {
          id: 'po1',
          poNumber: 'PO-2026-0001',
          supplierId: 'sup1',
          warehouseId: 'wh1',
          orderDate: new Date().toISOString(),
          expectedDeliveryDate: '',
          itemCount: 1,
          totalAmount: 1500,
          status: 'pending_approval',
          createdBy: 'u1',
        },
      ],
    });
    const approveMock = vi
      .spyOn(stockflowApi, 'approvePurchaseOrder')
      .mockResolvedValue({ success: true, data: {} });

    render(
      <MemoryRouter>
        <PurchaseOrdersPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('PO-2026-0001')).toBeInTheDocument();
    });
    expect(listMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Approve/i }));
    await waitFor(() => {
      expect(approveMock).toHaveBeenCalledWith('po1');
    });
  });
});
