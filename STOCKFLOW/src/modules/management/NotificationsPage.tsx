import { CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { formatDateTime } from '../../i18n/formatters';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';

export function NotificationsPage() {
  const { t, locale } = useT();
  const { notifications, markNotificationRead, markAllNotificationsRead } = useInventoryStore();

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.notifications}
        subtitle={t.notifications.subtitle}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.notifications }]}
        actions={
          <Button
            variant="outline"
            icon={<CheckCheck className="w-3.5 h-3.5" />}
            onClick={markAllNotificationsRead}
          >
            {t.topbar.markAllRead}
          </Button>
        }
      />

      <Card padding="none">
        <div className="divide-y divide-slate-100">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                !n.isRead ? 'bg-[#65B9E8]/5' : 'bg-white'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      n.category === 'out_of_stock'
                        ? 'danger'
                        : n.category === 'low_stock' || n.category === 'expiry'
                        ? 'warning'
                        : 'info'
                    }
                  >
                    {t.enums.notificationCategories[n.category]}
                  </Badge>
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#65B9E8]" />}
                  <span className="text-[11px] text-slate-400">{formatDateTime(n.createdAt, locale)}</span>
                </div>
                <div className="text-sm font-semibold text-[#142A43]">
                  {locale === 'ar' ? n.titleAr : n.title}
                </div>
                <p className="text-xs text-slate-600">{locale === 'ar' ? n.messageAr : n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <Button variant="ghost" size="xs" onClick={() => markNotificationRead(n.id)}>
                    {t.notifications.markRead}
                  </Button>
                )}
                <Link to={n.actionLink} onClick={() => markNotificationRead(n.id)}>
                  <Button variant="outline" size="xs">
                    {t.common.viewDetails}
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
