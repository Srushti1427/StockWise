import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from '../hooks/useAuth';
import { Toast } from '../components/ui';
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

const NotificationContext = createContext(null);

const POLL_INTERVAL_MS = 15000;

export function NotificationProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [liveToast, setLiveToast] = useState({
    visible: false,
    variant: 'info',
    title: '',
    message: '',
  });

  const seenIdsRef = useRef(new Set());
  const initializedRef = useRef(false);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated || user?.role === 'ADMIN') {
      setNotifications([]);
      setUnreadCount(0);
      seenIdsRef.current = new Set();
      initializedRef.current = false;
      return;
    }

    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    try {
      const res = await fetchNotifications({ page: 1, limit: 15 });
      const items = res.data.items || [];
      setNotifications(items);
      setUnreadCount(res.data.unreadCount || 0);

      if (!initializedRef.current) {
        items.forEach((n) => seenIdsRef.current.add(n._id));
        initializedRef.current = true;
      } else {
        const newestUnread = items.find(
          (n) => !n.isRead && !seenIdsRef.current.has(n._id)
        );
        items.forEach((n) => seenIdsRef.current.add(n._id));

        if (newestUnread) {
          const variantMap = {
            SUCCESS: 'success',
            ERROR: 'error',
            WARNING: 'warning',
            INFO: 'info',
          };
          setLiveToast({
            visible: true,
            variant: variantMap[newestUnread.severity] || 'info',
            title: newestUnread.title,
            message: newestUnread.description,
          });
        }
      }
    } catch {
      // Ignore transient polling errors
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    if (!isAuthenticated || user?.role === 'ADMIN') {
      setNotifications([]);
      setUnreadCount(0);
      seenIdsRef.current = new Set();
      initializedRef.current = false;
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    refreshNotifications();

    const interval = setInterval(refreshNotifications, POLL_INTERVAL_MS);
    const handleFocus = () => refreshNotifications();
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        refreshNotifications();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, user?._id, user?.role, refreshNotifications]);

  const markAsRead = useCallback(async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Preserve UI state on failure
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Preserve UI state on failure
    }
  }, []);

  const removeNotification = useCallback(async (id) => {
    const target = notifications.find((n) => n._id === id);
    try {
      await deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      if (target && !target.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      // Preserve UI state on failure
    }
  }, [notifications]);

  const contextValue = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      removeNotification,
    }),
    [
      notifications,
      unreadCount,
      loading,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      removeNotification,
    ]
  );

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
      {liveToast.visible && (
        <Toast
          visible={liveToast.visible}
          variant={liveToast.variant}
          title={liveToast.title}
          message={liveToast.message}
          onClose={() => setLiveToast((p) => ({ ...p, visible: false }))}
        />
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationProvider');
  }
  return ctx;
}

